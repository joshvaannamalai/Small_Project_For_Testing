using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Security;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.Services;

public sealed partial class YtDlpService : IYtDlpService
{
    private static readonly HashSet<string> AllowedHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtu.be"
    };

    private static readonly int[] StandardVideoHeights = [2160, 1440, 1080, 720, 480, 360, 240, 144];
    private static readonly string[] StandardAudioBitrates = ["320k", "192k", "128k"];

    private readonly IFileStorageService _fileStorage;
    private readonly ILogger<YtDlpService> _logger;
    private readonly string _configuredYtDlpPath;
    private readonly string _configuredFfmpegPath;
    private readonly TimeSpan _inspectTimeout;
    private readonly TimeSpan _downloadTimeout;

    public YtDlpService(
        IConfiguration configuration,
        IFileStorageService fileStorage,
        ILogger<YtDlpService> logger)
    {
        _fileStorage = fileStorage;
        _logger = logger;

        _configuredYtDlpPath = configuration["Downloader:YtDlpPath"] ?? "yt-dlp";
        _configuredFfmpegPath = configuration["Downloader:FfmpegPath"] ?? "ffmpeg";

        var inspectSeconds = configuration.GetValue("Downloader:InspectTimeoutSeconds", 45);
        var downloadMinutes = configuration.GetValue("Downloader:DownloadTimeoutMinutes", 30);

        _inspectTimeout = TimeSpan.FromSeconds(Math.Clamp(inspectSeconds, 10, 180));
        _downloadTimeout = TimeSpan.FromMinutes(Math.Clamp(downloadMinutes, 2, 180));
    }

    public Uri ValidateAndNormalizeUrl(string rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl))
        {
            throw new InvalidMediaUrlException("Please enter a YouTube URL.");
        }

        var trimmed = rawUrl.Trim();
        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
        {
            throw new InvalidMediaUrlException("The URL format is invalid. Please enter a valid YouTube URL.");
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidMediaUrlException("Only HTTP and HTTPS YouTube URLs are supported.");
        }

        if (!AllowedHosts.Contains(uri.Host))
        {
            throw new InvalidMediaUrlException(
                "Unsupported domain. Only youtube.com, www.youtube.com, m.youtube.com, and youtu.be URLs are allowed.");
        }

        var hasVideoIdentifier = HasYouTubeVideoIdentifier(uri);
        if (!hasVideoIdentifier)
        {
            throw new InvalidMediaUrlException(
                "Please provide a valid YouTube video URL (for example, youtube.com/watch?v=... or youtu.be/...).");
        }

        return uri;
    }

    public string MaskUrlForLogging(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            return "[invalid-url]";
        }

        var path = uri.AbsolutePath.Length > 12
            ? uri.AbsolutePath[..12] + "..."
            : uri.AbsolutePath;

        return string.IsNullOrEmpty(uri.Query)
            ? $"{uri.Scheme}://{uri.Host}{path}"
            : $"{uri.Scheme}://{uri.Host}{path}?[redacted]";
    }

    public async Task<VideoMetadata> InspectAsync(string url, CancellationToken cancellationToken)
    {
        var validUri = ValidateAndNormalizeUrl(url);
        var ytDlpExecutable = ResolveExecutablePath(_configuredYtDlpPath);
        await EnsureToolAvailableAsync(ytDlpExecutable, "--version", "yt-dlp", cancellationToken);

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(_inspectTimeout);

        var startInfo = CreateBaseStartInfo(ytDlpExecutable);
        startInfo.ArgumentList.Add("--dump-single-json");
        startInfo.ArgumentList.Add("--no-playlist");
        startInfo.ArgumentList.Add("--no-warnings");
        startInfo.ArgumentList.Add("--skip-download");
        startInfo.ArgumentList.Add(validUri.ToString());

        _logger.LogInformation("Inspecting metadata for {MaskedUrl}", MaskUrlForLogging(validUri.ToString()));

        var (exitCode, stdout, stderr) = await RunBufferedProcessAsync(startInfo, "yt-dlp", timeoutCts.Token);

        if (exitCode != 0 || string.IsNullOrWhiteSpace(stdout))
        {
            throw MapYtDlpFailure(stderr, "Failed to inspect YouTube video metadata.");
        }

        return ParseMetadataJson(stdout);
    }

    public async Task<string> DownloadAsync(
        DownloadJob job,
        Func<DownloadProgressUpdate, Task> onProgress,
        CancellationToken cancellationToken)
    {
        var validUri = ValidateAndNormalizeUrl(job.Url);
        var ytDlpExecutable = ResolveExecutablePath(_configuredYtDlpPath);
        var ffmpegExecutable = ResolveExecutablePath(_configuredFfmpegPath);

        await EnsureToolAvailableAsync(ytDlpExecutable, "--version", "yt-dlp", cancellationToken);
        await EnsureToolAvailableAsync(ffmpegExecutable, "-version", "ffmpeg", cancellationToken);

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(_downloadTimeout);

        var basePath = _fileStorage.BuildUniqueBasePath(job.Title, job.JobId);
        var outputTemplate = $"{basePath}.%(ext)s";
        var isAudio = string.Equals(job.Format, "mp3", StringComparison.OrdinalIgnoreCase);

        var startInfo = CreateBaseStartInfo(ytDlpExecutable);
        startInfo.ArgumentList.Add("--newline");
        startInfo.ArgumentList.Add("--progress");
        startInfo.ArgumentList.Add("--no-playlist");
        startInfo.ArgumentList.Add("--no-warnings");

        if (Path.IsPathRooted(ffmpegExecutable))
        {
            startInfo.ArgumentList.Add("--ffmpeg-location");
            startInfo.ArgumentList.Add(ffmpegExecutable);
        }

        if (isAudio)
        {
            var bitrate = ParseAudioBitrate(job.Quality);
            startInfo.ArgumentList.Add("-f");
            startInfo.ArgumentList.Add("bestaudio/best");
            startInfo.ArgumentList.Add("-x");
            startInfo.ArgumentList.Add("--audio-format");
            startInfo.ArgumentList.Add("mp3");
            startInfo.ArgumentList.Add("--audio-quality");
            startInfo.ArgumentList.Add($"{bitrate}K");

            if (job.EmbedMetadata)
            {
                startInfo.ArgumentList.Add("--embed-metadata");
                startInfo.ArgumentList.Add("--embed-thumbnail");
                startInfo.ArgumentList.Add("--convert-thumbnails");
                startInfo.ArgumentList.Add("jpg");
            }
        }
        else
        {
            var height = ParseVideoHeight(job.Quality);
            startInfo.ArgumentList.Add("-f");
            startInfo.ArgumentList.Add(
                $"bv*[height<={height}][ext=mp4]+ba[ext=m4a]/bv*[height<={height}]+ba/b[height<={height}]/b");
            startInfo.ArgumentList.Add("--merge-output-format");
            startInfo.ArgumentList.Add("mp4");
        }

        startInfo.ArgumentList.Add("-o");
        startInfo.ArgumentList.Add(outputTemplate);
        startInfo.ArgumentList.Add(validUri.ToString());

        _logger.LogInformation(
            "Starting yt-dlp download for job {JobId} ({Format}, {Quality}) from {MaskedUrl}",
            job.JobId,
            job.Format,
            job.Quality,
            MaskUrlForLogging(validUri.ToString()));

        try
        {
            await onProgress(new DownloadProgressUpdate(DownloadStatus.Downloading, 0, string.Empty, string.Empty));

            var (exitCode, stderr) = await RunStreamingDownloadAsync(
                startInfo,
                onProgress,
                timeoutCts.Token);

            if (exitCode != 0)
            {
                _fileStorage.CleanupTemporaryFiles(basePath);
                throw MapYtDlpFailure(stderr, "Download failed while processing the media.");
            }

            var expectedExtension = isAudio ? ".mp3" : ".mp4";
            var outputFile = ResolveCompletedFile(basePath, expectedExtension);

            if (outputFile is null || !_fileStorage.FileExists(outputFile))
            {
                _fileStorage.CleanupTemporaryFiles(basePath);
                throw new MediaProcessException("Download finished, but the output media file could not be located.");
            }

            _fileStorage.CleanupTemporaryFiles(basePath, keepFilePath: outputFile);
            return outputFile;
        }
        catch
        {
            _fileStorage.CleanupTemporaryFiles(basePath);
            throw;
        }
    }

    private async Task EnsureToolAvailableAsync(
        string executable,
        string versionArg,
        string toolName,
        CancellationToken cancellationToken)
    {
        try
        {
            var startInfo = CreateBaseStartInfo(executable);
            startInfo.ArgumentList.Add(versionArg);

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(10));

            using var process = Process.Start(startInfo)
                ?? throw new ToolMissingException(toolName, $"{toolName} could not be started.");

            await process.WaitForExitAsync(timeoutCts.Token);
            if (process.ExitCode != 0)
            {
                throw new ToolMissingException(
                    toolName,
                    $"{toolName} is not installed or returned an error. Please verify your {toolName} installation.");
            }
        }
        catch (ToolMissingException)
        {
            throw;
        }
        catch (Win32Exception)
        {
            throw new ToolMissingException(
                toolName,
                $"{toolName} is not installed or not available on the system PATH. Please install {toolName} to continue.");
        }
        catch (FileNotFoundException)
        {
            throw new ToolMissingException(
                toolName,
                $"{toolName} executable was not found at '{executable}'. Please install {toolName}.");
        }
    }

    private static ProcessStartInfo CreateBaseStartInfo(string fileName)
    {
        var startInfo = new ProcessStartInfo
        {
            FileName = fileName,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };

        if (OperatingSystem.IsWindows())
        {
            // Include User/Machine PATH entries so freshly installed tools (e.g. via winget)
            // are visible even when the host process inherited an older PATH.
            var mergedPath = string.Join(Path.PathSeparator, GetEffectivePathEntries());
            if (!string.IsNullOrEmpty(mergedPath))
            {
                startInfo.Environment["PATH"] = mergedPath;
            }
        }

        return startInfo;
    }

    private static string ResolveExecutablePath(string configuredPath)
    {
        if (string.IsNullOrWhiteSpace(configuredPath))
        {
            return configuredPath;
        }

        var trimmed = configuredPath.Trim();
        if (Path.IsPathRooted(trimmed) ||
            trimmed.Contains(Path.DirectorySeparatorChar) ||
            trimmed.Contains(Path.AltDirectorySeparatorChar))
        {
            return trimmed;
        }

        var candidateNames = OperatingSystem.IsWindows() &&
                             !trimmed.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)
            ? new[] { trimmed, $"{trimmed}.exe" }
            : new[] { trimmed };

        foreach (var directory in GetEffectivePathEntries())
        {
            foreach (var name in candidateNames)
            {
                var candidate = Path.Combine(directory, name);
                if (File.Exists(candidate))
                {
                    return candidate;
                }
            }
        }

        if (OperatingSystem.IsWindows())
        {
            var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var wingetPackages = Path.Combine(localAppData, "Microsoft", "WinGet", "Packages");
            if (Directory.Exists(wingetPackages))
            {
                var exeName = candidateNames[^1];
                var match = Directory.EnumerateFiles(wingetPackages, exeName, SearchOption.AllDirectories)
                    .FirstOrDefault();
                if (!string.IsNullOrEmpty(match))
                {
                    return match;
                }
            }
        }

        return trimmed;
    }

    private static IReadOnlyList<string> GetEffectivePathEntries()
    {
        var comparer = OperatingSystem.IsWindows() ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal;
        var seen = new HashSet<string>(comparer);
        var entries = new List<string>();

        void AddPathValue(string? rawPath)
        {
            if (string.IsNullOrWhiteSpace(rawPath))
            {
                return;
            }

            foreach (var segment in rawPath.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (seen.Add(segment))
                {
                    entries.Add(segment);
                }
            }
        }

        AddPathValue(Environment.GetEnvironmentVariable("PATH"));

        if (OperatingSystem.IsWindows())
        {
            AddPathValue(TryGetEnvironmentVariable("Path", EnvironmentVariableTarget.User));
            AddPathValue(TryGetEnvironmentVariable("Path", EnvironmentVariableTarget.Machine));

            var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (!string.IsNullOrWhiteSpace(localAppData))
            {
                var wingetLinks = Path.Combine(localAppData, "Microsoft", "WinGet", "Links");
                if (Directory.Exists(wingetLinks) && seen.Add(wingetLinks))
                {
                    entries.Add(wingetLinks);
                }
            }
        }

        return entries;
    }

    private static string? TryGetEnvironmentVariable(string name, EnvironmentVariableTarget target)
    {
        try
        {
            return Environment.GetEnvironmentVariable(name, target);
        }
        catch (Exception ex) when (ex is SecurityException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private async Task<(int ExitCode, string Stdout, string Stderr)> RunBufferedProcessAsync(
        ProcessStartInfo startInfo,
        string toolName,
        CancellationToken cancellationToken)
    {
        Process process;
        try
        {
            process = Process.Start(startInfo)
                ?? throw new ToolMissingException(toolName, $"{toolName} process could not be launched.");
        }
        catch (Win32Exception)
        {
            throw new ToolMissingException(
                toolName,
                $"{toolName} is not installed or not available on the system PATH.");
        }

        using (process)
        {
            var stdoutTask = process.StandardOutput.ReadToEndAsync(cancellationToken);
            var stderrTask = process.StandardError.ReadToEndAsync(cancellationToken);

            try
            {
                await process.WaitForExitAsync(cancellationToken);
            }
            catch (OperationCanceledException)
            {
                TryKillProcessTree(process);
                throw new MediaProcessException("The media inspection timed out or was cancelled.");
            }

            var stdout = await stdoutTask;
            var stderr = await stderrTask;
            return (process.ExitCode, stdout, stderr);
        }
    }

    private async Task<(int ExitCode, string Stderr)> RunStreamingDownloadAsync(
        ProcessStartInfo startInfo,
        Func<DownloadProgressUpdate, Task> onProgress,
        CancellationToken cancellationToken)
    {
        Process process;
        try
        {
            process = Process.Start(startInfo)
                ?? throw new ToolMissingException("yt-dlp", "yt-dlp process could not be launched.");
        }
        catch (Win32Exception)
        {
            throw new ToolMissingException(
                "yt-dlp",
                "yt-dlp is not installed or not available on the system PATH.");
        }

        using (process)
        {
            var stderrBuilder = new StringBuilder();
            var lastStatus = DownloadStatus.Downloading;
            var lastProgress = 0.0;
            var lastEmitTime = DateTime.UtcNow;

            var stderrTask = Task.Run(async () =>
            {
                while (await process.StandardError.ReadLineAsync(cancellationToken) is { } errLine)
                {
                    stderrBuilder.AppendLine(errLine);
                }
            }, cancellationToken);

            var stdoutTask = Task.Run(async () =>
            {
                while (await process.StandardOutput.ReadLineAsync(cancellationToken) is { } line)
                {
                    if (IsPostProcessingLine(line))
                    {
                        if (lastStatus != DownloadStatus.Converting)
                        {
                            lastStatus = DownloadStatus.Converting;
                            lastProgress = Math.Max(lastProgress, 95);
                            await onProgress(new DownloadProgressUpdate(
                                DownloadStatus.Converting,
                                lastProgress,
                                string.Empty,
                                "00:00"));
                        }

                        continue;
                    }

                    var match = ProgressLineRegex().Match(line);
                    if (!match.Success)
                    {
                        continue;
                    }

                    if (!double.TryParse(
                        match.Groups["percent"].Value,
                        NumberStyles.Float,
                        CultureInfo.InvariantCulture,
                        out var percent))
                    {
                        continue;
                    }

                    percent = Math.Clamp(percent, 0, 100);
                    var speed = match.Groups["speed"].Success ? match.Groups["speed"].Value : string.Empty;
                    var eta = match.Groups["eta"].Success ? match.Groups["eta"].Value : string.Empty;

                    // Keep multi-stream downloads monotonic until conversion starts
                    if (percent < lastProgress && lastProgress > 80 && percent < 10)
                    {
                        // Second stream (audio) started downloading; keep progress high
                        percent = Math.Max(lastProgress, 85 + (percent * 0.1));
                    }
                    else
                    {
                        lastProgress = Math.Max(lastProgress, percent);
                    }

                    var now = DateTime.UtcNow;
                    if (now - lastEmitTime >= TimeSpan.FromMilliseconds(200) || percent >= 100)
                    {
                        lastEmitTime = now;
                        await onProgress(new DownloadProgressUpdate(
                            lastStatus,
                            Math.Round(lastProgress, 1),
                            speed,
                            eta));
                    }
                }
            }, cancellationToken);

            try
            {
                await Task.WhenAll(stdoutTask, stderrTask);
                await process.WaitForExitAsync(cancellationToken);
            }
            catch (OperationCanceledException)
            {
                TryKillProcessTree(process);
                throw new MediaProcessException("The download timed out or was cancelled.");
            }

            return (process.ExitCode, stderrBuilder.ToString());
        }
    }

    private string? ResolveCompletedFile(string basePath, string expectedExtension)
    {
        var expectedPath = $"{basePath}{expectedExtension}";
        if (File.Exists(expectedPath))
        {
            return expectedPath;
        }

        var directory = Path.GetDirectoryName(basePath);
        var prefix = Path.GetFileName(basePath);
        if (string.IsNullOrEmpty(directory) || string.IsNullOrEmpty(prefix) || !Directory.Exists(directory))
        {
            return null;
        }

        var tempExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            ".part", ".ytdl", ".temp", ".jpg", ".jpeg", ".png", ".webp"
        };

        return Directory
            .EnumerateFiles(directory, $"{prefix}.*")
            .FirstOrDefault(f => !tempExtensions.Contains(Path.GetExtension(f)));
    }

    private static VideoMetadata ParseMetadataJson(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;

        var title = GetStringProperty(root, "title") ?? "Untitled YouTube Video";
        var thumbnail = GetStringProperty(root, "thumbnail") ?? string.Empty;
        var channel = GetStringProperty(root, "channel")
            ?? GetStringProperty(root, "uploader")
            ?? "Unknown Channel";

        var durationSeconds = 0;
        if (root.TryGetProperty("duration", out var durationProp) &&
            durationProp.ValueKind == JsonValueKind.Number &&
            durationProp.TryGetDouble(out var durationDouble))
        {
            durationSeconds = (int)Math.Round(durationDouble);
        }

        var availableHeights = new HashSet<int>();
        if (root.TryGetProperty("formats", out var formatsProp) &&
            formatsProp.ValueKind == JsonValueKind.Array)
        {
            foreach (var format in formatsProp.EnumerateArray())
            {
                var vcodec = GetStringProperty(format, "vcodec");
                if (string.Equals(vcodec, "none", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (format.TryGetProperty("height", out var heightProp) &&
                    heightProp.ValueKind == JsonValueKind.Number &&
                    heightProp.TryGetInt32(out var height) &&
                    height > 0)
                {
                    availableHeights.Add(height);
                }
            }
        }

        var videoQualities = StandardVideoHeights
            .Where(availableHeights.Contains)
            .Select(h => $"{h}p")
            .ToList();

        if (videoQualities.Count == 0 && availableHeights.Count > 0)
        {
            var maxHeight = availableHeights.Max();
            videoQualities = StandardVideoHeights
                .Where(h => h <= maxHeight)
                .Select(h => $"{h}p")
                .ToList();
        }

        if (videoQualities.Count == 0)
        {
            videoQualities = ["1080p", "720p", "480p", "360p"];
        }

        return new VideoMetadata
        {
            Title = title,
            ThumbnailUrl = thumbnail,
            Channel = channel,
            DurationSeconds = durationSeconds,
            VideoQualities = videoQualities,
            AudioBitrates = [.. StandardAudioBitrates]
        };
    }

    private static string? GetStringProperty(JsonElement element, string propertyName)
    {
        if (element.TryGetProperty(propertyName, out var prop) && prop.ValueKind == JsonValueKind.String)
        {
            return prop.GetString();
        }

        return null;
    }

    private static bool HasYouTubeVideoIdentifier(Uri uri)
    {
        var host = uri.Host.ToLowerInvariant();
        var path = uri.AbsolutePath.Trim('/');

        if (host == "youtu.be")
        {
            return !string.IsNullOrWhiteSpace(path);
        }

        if (path.StartsWith("shorts/", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("live/", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("embed/", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("v/", StringComparison.OrdinalIgnoreCase))
        {
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            return segments.Length >= 2 && !string.IsNullOrWhiteSpace(segments[1]);
        }

        if (string.Equals(path, "watch", StringComparison.OrdinalIgnoreCase) || string.IsNullOrEmpty(path))
        {
            var query = uri.Query.TrimStart('?');
            foreach (var pair in query.Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var parts = pair.Split('=', 2);
                if (parts.Length == 2 &&
                    string.Equals(parts[0], "v", StringComparison.OrdinalIgnoreCase) &&
                    !string.IsNullOrWhiteSpace(parts[1]))
                {
                    return true;
                }
            }
        }

        return false;
    }

    private static int ParseVideoHeight(string quality)
    {
        var digits = new string(quality.Where(char.IsDigit).ToArray());
        return int.TryParse(digits, out var height) && height is >= 144 and <= 4320 ? height : 720;
    }

    private static int ParseAudioBitrate(string quality)
    {
        var digits = new string(quality.Where(char.IsDigit).ToArray());
        return int.TryParse(digits, out var kbps) && kbps is >= 64 and <= 320 ? kbps : 192;
    }

    private static bool IsPostProcessingLine(string line) =>
        line.StartsWith("[Merger]", StringComparison.OrdinalIgnoreCase) ||
        line.StartsWith("[ExtractAudio]", StringComparison.OrdinalIgnoreCase) ||
        line.StartsWith("[Metadata]", StringComparison.OrdinalIgnoreCase) ||
        line.StartsWith("[EmbedThumbnail]", StringComparison.OrdinalIgnoreCase) ||
        line.StartsWith("[VideoRemuxer]", StringComparison.OrdinalIgnoreCase);

    private static DownloaderException MapYtDlpFailure(string stderr, string fallbackMessage)
    {
        var text = stderr ?? string.Empty;

        if (text.Contains("Private video", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("video is private", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaUnavailableException("This video is private and cannot be accessed.");
        }

        if (text.Contains("Sign in to confirm your age", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("age-restricted", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaUnavailableException("This video is age-restricted and cannot be downloaded without sign-in.");
        }

        if (text.Contains("not available in your country", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("blocked it in your country", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("geo", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaUnavailableException("This video is region-blocked and unavailable in this location.");
        }

        if (text.Contains("DRM", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("widevine", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaUnavailableException("This media is DRM-protected and cannot be downloaded.");
        }

        if (text.Contains("Video unavailable", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("unavailable", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("removed by the uploader", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("Incomplete YouTube ID", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaUnavailableException("This video is unavailable, deleted, or does not exist.");
        }

        if (text.Contains("Unsupported URL", StringComparison.OrdinalIgnoreCase))
        {
            return new InvalidMediaUrlException("The provided URL is not a supported YouTube video URL.");
        }

        if (text.Contains("ffmpeg", StringComparison.OrdinalIgnoreCase) &&
            text.Contains("not found", StringComparison.OrdinalIgnoreCase))
        {
            return new ToolMissingException("ffmpeg", "ffmpeg is required for merging or converting media, but was not found.");
        }

        if (text.Contains("429", StringComparison.OrdinalIgnoreCase) ||
            text.Contains("Too Many Requests", StringComparison.OrdinalIgnoreCase))
        {
            return new MediaProcessException("YouTube temporarily rate-limited requests. Please try again in a moment.");
        }

        return new MediaProcessException(fallbackMessage);
    }

    private static void TryKillProcessTree(Process process)
    {
        try
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
        catch
        {
            // Best-effort cleanup
        }
    }

    [GeneratedRegex(@"\[download\]\s+(?<percent>\d+(?:\.\d+)?)%(?:.*?at\s+(?<speed>\S+))?(?:.*?ETA\s+(?<eta>\S+))?", RegexOptions.Compiled)]
    private static partial Regex ProgressLineRegex();
}
