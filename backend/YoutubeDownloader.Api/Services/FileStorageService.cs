using System.Text.RegularExpressions;

namespace YoutubeDownloader.Api.Services;

public sealed partial class FileStorageService : IFileStorageService
{
    private readonly ILogger<FileStorageService> _logger;

    public string DownloadsDirectory { get; }

    public FileStorageService(
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<FileStorageService> logger)
    {
        _logger = logger;

        var configuredPath = configuration["Storage:DownloadsPath"] ?? "../../downloads";
        var resolvedPath = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.GetFullPath(Path.Combine(environment.ContentRootPath, configuredPath));

        DownloadsDirectory = Path.GetFullPath(resolvedPath);
        Directory.CreateDirectory(DownloadsDirectory);
    }

    public string SanitizeFileName(string rawName, string fallback = "youtube-media")
    {
        if (string.IsNullOrWhiteSpace(rawName))
        {
            return fallback;
        }

        // Remove path separators and invalid filename characters
        var invalidChars = Path.GetInvalidFileNameChars();
        var cleanedChars = rawName
            .Where(c => !invalidChars.Contains(c) && c != '/' && c != '\\')
            .ToArray();

        var cleaned = new string(cleanedChars).Trim();
        cleaned = MultiWhitespaceRegex().Replace(cleaned, " ");
        cleaned = cleaned.Replace("..", string.Empty).Trim('.', ' ');

        if (string.IsNullOrWhiteSpace(cleaned))
        {
            return fallback;
        }

        const int maxLength = 100;
        return cleaned.Length > maxLength ? cleaned[..maxLength].TrimEnd('.', ' ') : cleaned;
    }

    public string BuildUniqueBasePath(string title, Guid jobId)
    {
        var safeTitle = SanitizeFileName(title);
        var shortId = jobId.ToString("N")[..8];
        var fileBase = $"{safeTitle}_{shortId}";
        var fullPath = Path.GetFullPath(Path.Combine(DownloadsDirectory, fileBase));
        EnsureWithinDownloadsDirectory(fullPath);
        return fullPath;
    }

    public string GetDownloadFileName(string title, string format, string actualFilePath)
    {
        var ext = Path.GetExtension(actualFilePath);
        if (string.IsNullOrWhiteSpace(ext))
        {
            ext = string.Equals(format, "mp3", StringComparison.OrdinalIgnoreCase) ? ".mp3" : ".mp4";
        }

        var safeTitle = SanitizeFileName(title);
        return $"{safeTitle}{ext}";
    }

    public bool FileExists(string? storedFilePath)
    {
        if (string.IsNullOrWhiteSpace(storedFilePath))
        {
            return false;
        }

        var fullPath = ResolveSafeExistingPath(storedFilePath);
        return fullPath is not null && File.Exists(fullPath);
    }

    public long GetFileSize(string? storedFilePath)
    {
        if (string.IsNullOrWhiteSpace(storedFilePath))
        {
            return 0;
        }

        var fullPath = ResolveSafeExistingPath(storedFilePath);
        if (fullPath is null || !File.Exists(fullPath))
        {
            return 0;
        }

        return new FileInfo(fullPath).Length;
    }

    public Stream OpenReadStream(string storedFilePath)
    {
        var fullPath = ResolveSafeExistingPath(storedFilePath);
        if (fullPath is null || !File.Exists(fullPath))
        {
            throw new FileNotFoundException("Downloaded media file could not be found.");
        }

        return new FileStream(
            fullPath,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            bufferSize: 64 * 1024,
            useAsync: true);
    }

    public void DeleteFileIfExists(string? storedFilePath)
    {
        if (string.IsNullOrWhiteSpace(storedFilePath))
        {
            return;
        }

        var fullPath = ResolveSafeExistingPath(storedFilePath);
        if (fullPath is null || !File.Exists(fullPath))
        {
            return;
        }

        try
        {
            File.Delete(fullPath);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to delete media file.");
        }
    }

    public void CleanupTemporaryFiles(string basePath, string? keepFilePath = null)
    {
        try
        {
            var directory = Path.GetDirectoryName(basePath);
            var prefix = Path.GetFileName(basePath);
            if (string.IsNullOrEmpty(directory) || string.IsNullOrEmpty(prefix) || !Directory.Exists(directory))
            {
                return;
            }

            var resolvedKeep = keepFilePath is not null ? Path.GetFullPath(keepFilePath) : null;

            foreach (var candidate in Directory.EnumerateFiles(directory, $"{prefix}*"))
            {
                var fullCandidate = Path.GetFullPath(candidate);
                EnsureWithinDownloadsDirectory(fullCandidate);

                if (resolvedKeep is not null && string.Equals(fullCandidate, resolvedKeep, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                try
                {
                    File.Delete(fullCandidate);
                }
                catch (Exception ex)
                {
                    _logger.LogDebug(ex, "Unable to delete temporary file {FileName}", Path.GetFileName(fullCandidate));
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Cleanup of temporary download files failed.");
        }
    }

    private string? ResolveSafeExistingPath(string candidatePath)
    {
        try
        {
            var fullPath = Path.IsPathRooted(candidatePath)
                ? Path.GetFullPath(candidatePath)
                : Path.GetFullPath(Path.Combine(DownloadsDirectory, candidatePath));

            EnsureWithinDownloadsDirectory(fullPath);
            return fullPath;
        }
        catch
        {
            return null;
        }
    }

    private void EnsureWithinDownloadsDirectory(string fullPath)
    {
        var rootWithSep = DownloadsDirectory.EndsWith(Path.DirectorySeparatorChar)
            ? DownloadsDirectory
            : DownloadsDirectory + Path.DirectorySeparatorChar;

        if (!fullPath.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Access outside the downloads directory is forbidden.");
        }
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiWhitespaceRegex();
}
