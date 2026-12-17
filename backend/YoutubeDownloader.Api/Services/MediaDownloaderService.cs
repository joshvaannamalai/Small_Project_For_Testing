using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using YoutubeDownloader.Api.BackgroundJobs;
using YoutubeDownloader.Api.Data;
using YoutubeDownloader.Api.DTOs;
using YoutubeDownloader.Api.Hubs;
using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.Services;

public sealed class MediaDownloaderService(
    IYtDlpService ytDlpService,
    IFileStorageService fileStorage,
    DownloadQueue queue,
    AppDbContext dbContext,
    IHubContext<DownloadProgressHub> hubContext,
    ILogger<MediaDownloaderService> logger) : IMediaDownloaderService
{
    public async Task<InspectResponse> InspectAsync(string url, CancellationToken cancellationToken)
    {
        var metadata = await ytDlpService.InspectAsync(url, cancellationToken);

        return new InspectResponse
        {
            Title = metadata.Title,
            ThumbnailUrl = metadata.ThumbnailUrl,
            Channel = metadata.Channel,
            DurationSeconds = metadata.DurationSeconds,
            VideoQualities = metadata.VideoQualities,
            AudioBitrates = metadata.AudioBitrates
        };
    }

    public async Task<DownloadResponse> QueueDownloadAsync(DownloadRequest request, CancellationToken cancellationToken)
    {
        var normalizedUri = ytDlpService.ValidateAndNormalizeUrl(request.Url);
        var mode = request.Mode.Trim().ToLowerInvariant();
        var quality = NormalizeQuality(mode, request.Quality);

        var job = new DownloadJob
        {
            JobId = Guid.NewGuid(),
            Url = normalizedUri.ToString(),
            Title = string.IsNullOrWhiteSpace(request.Title) ? "Untitled Video" : request.Title.Trim(),
            ThumbnailUrl = request.ThumbnailUrl?.Trim() ?? string.Empty,
            Format = mode,
            Quality = quality,
            EmbedMetadata = request.EmbedMetadata,
            Status = DownloadStatus.Queued,
            Progress = 0,
            Speed = string.Empty,
            Eta = string.Empty,
            CreatedAt = DateTime.UtcNow
        };

        await queue.EnqueueAsync(job, cancellationToken);

        logger.LogInformation(
            "Enqueued job {JobId} ({Format}/{Quality}) for {MaskedUrl}",
            job.JobId,
            job.Format,
            job.Quality,
            ytDlpService.MaskUrlForLogging(job.Url));

        await hubContext.Clients.All.SendAsync(
            "jobAdded",
            DownloadProgressPayload.FromJob(job),
            cancellationToken);

        return new DownloadResponse { JobId = job.JobId };
    }

    public async Task<FileDownloadResult> OpenCompletedFileAsync(Guid jobId, CancellationToken cancellationToken)
    {
        string? filePath = null;
        string? title = null;
        string? format = null;
        string? downloadFileName = null;

        if (queue.TryGetJob(jobId, out var job) && job is not null)
        {
            if (job.Status != DownloadStatus.Completed || string.IsNullOrWhiteSpace(job.FilePath))
            {
                throw new ResourceNotFoundException("Download is not completed or the file is unavailable.");
            }

            filePath = job.FilePath;
            title = job.Title;
            format = job.Format;
            downloadFileName = job.DownloadFileName;
        }
        else
        {
            var history = await dbContext.DownloadHistories
                .AsNoTracking()
                .FirstOrDefaultAsync(h => h.Id == jobId, cancellationToken);

            if (history is null ||
                !string.Equals(history.Status, DownloadStatus.Completed.ToString(), StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(history.FilePath))
            {
                throw new ResourceNotFoundException("Completed download file was not found.");
            }

            filePath = history.FilePath;
            title = history.Title;
            format = history.Format;
        }

        if (!fileStorage.FileExists(filePath))
        {
            throw new ResourceNotFoundException("The downloaded media file no longer exists on the server.");
        }

        var stream = fileStorage.OpenReadStream(filePath);
        var resolvedFileName = downloadFileName
            ?? fileStorage.GetDownloadFileName(title ?? "youtube-media", format ?? "video", filePath);
        var contentType = string.Equals(format, "mp3", StringComparison.OrdinalIgnoreCase)
            ? "audio/mpeg"
            : "video/mp4";

        return new FileDownloadResult(stream, contentType, resolvedFileName);
    }

    public IReadOnlyList<DownloadProgressPayload> GetQueueSnapshot() =>
        queue.GetAllJobs()
            .OrderByDescending(j => j.CreatedAt)
            .Select(DownloadProgressPayload.FromJob)
            .ToList();

    public async Task<bool> RemoveQueueJobAsync(Guid jobId, CancellationToken cancellationToken)
    {
        if (!queue.RemoveJob(jobId))
        {
            return false;
        }

        await hubContext.Clients.All.SendAsync("jobRemoved", new { jobId }, cancellationToken);
        return true;
    }

    public async Task<IReadOnlyList<Guid>> ClearCompletedQueueJobsAsync(CancellationToken cancellationToken)
    {
        var removedIds = queue.ClearCompleted();
        if (removedIds.Count > 0)
        {
            await hubContext.Clients.All.SendAsync("clearCompleted", new { jobIds = removedIds }, cancellationToken);
        }

        return removedIds;
    }

    private static string NormalizeQuality(string mode, string quality)
    {
        var trimmed = quality.Trim().ToLowerInvariant();
        if (mode == "mp3")
        {
            return trimmed switch
            {
                "320k" or "320kbps" or "320" => "320k",
                "192k" or "192kbps" or "192" => "192k",
                "128k" or "128kbps" or "128" => "128k",
                _ => "192k"
            };
        }

        var digits = new string(trimmed.Where(char.IsDigit).ToArray());
        return int.TryParse(digits, out var height) && height is >= 144 and <= 4320
            ? $"{height}p"
            : "720p";
    }
}
