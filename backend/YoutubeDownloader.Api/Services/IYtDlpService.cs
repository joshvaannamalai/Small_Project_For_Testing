using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.Services;

public sealed record DownloadProgressUpdate(
    DownloadStatus Status,
    double Progress,
    string Speed,
    string Eta);

public interface IYtDlpService
{
    Uri ValidateAndNormalizeUrl(string rawUrl);
    string MaskUrlForLogging(string url);
    Task<VideoMetadata> InspectAsync(string url, CancellationToken cancellationToken);
    Task<string> DownloadAsync(
        DownloadJob job,
        Func<DownloadProgressUpdate, Task> onProgress,
        CancellationToken cancellationToken);
}
