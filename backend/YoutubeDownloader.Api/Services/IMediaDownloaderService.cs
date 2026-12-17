using YoutubeDownloader.Api.DTOs;
using YoutubeDownloader.Api.Hubs;

namespace YoutubeDownloader.Api.Services;

public sealed record FileDownloadResult(
    Stream FileStream,
    string ContentType,
    string DownloadFileName);

public interface IMediaDownloaderService
{
    Task<InspectResponse> InspectAsync(string url, CancellationToken cancellationToken);
    Task<DownloadResponse> QueueDownloadAsync(DownloadRequest request, CancellationToken cancellationToken);
    Task<FileDownloadResult> OpenCompletedFileAsync(Guid jobId, CancellationToken cancellationToken);
    IReadOnlyList<DownloadProgressPayload> GetQueueSnapshot();
    Task<bool> RemoveQueueJobAsync(Guid jobId, CancellationToken cancellationToken);
    Task<IReadOnlyList<Guid>> ClearCompletedQueueJobsAsync(CancellationToken cancellationToken);
}
