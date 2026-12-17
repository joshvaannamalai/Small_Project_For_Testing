using Microsoft.AspNetCore.SignalR;
using YoutubeDownloader.Api.Data;
using YoutubeDownloader.Api.Hubs;
using YoutubeDownloader.Api.Models;
using YoutubeDownloader.Api.Services;

namespace YoutubeDownloader.Api.BackgroundJobs;

public sealed class DownloadWorker : BackgroundService
{
    private readonly DownloadQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IYtDlpService _ytDlpService;
    private readonly IFileStorageService _fileStorage;
    private readonly IHubContext<DownloadProgressHub> _hubContext;
    private readonly ILogger<DownloadWorker> _logger;
    private readonly SemaphoreSlim _concurrencySemaphore;

    public DownloadWorker(
        DownloadQueue queue,
        IServiceScopeFactory scopeFactory,
        IYtDlpService ytDlpService,
        IFileStorageService fileStorage,
        IHubContext<DownloadProgressHub> hubContext,
        IConfiguration configuration,
        ILogger<DownloadWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _ytDlpService = ytDlpService;
        _fileStorage = fileStorage;
        _hubContext = hubContext;
        _logger = logger;

        var maxConcurrent = Math.Clamp(configuration.GetValue("Downloader:MaxConcurrentDownloads", 2), 1, 6);
        _concurrencySemaphore = new SemaphoreSlim(maxConcurrent, maxConcurrent);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Download background worker started.");

        var activeTasks = new List<Task>();

        while (!stoppingToken.IsCancellationRequested)
        {
            DownloadJob job;
            try
            {
                job = await _queue.DequeueAsync(stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }

            await _concurrencySemaphore.WaitAsync(stoppingToken);

            var task = Task.Run(async () =>
            {
                try
                {
                    await ProcessJobAsync(job, stoppingToken);
                }
                finally
                {
                    _concurrencySemaphore.Release();
                }
            }, stoppingToken);

            lock (activeTasks)
            {
                activeTasks.RemoveAll(t => t.IsCompleted);
                activeTasks.Add(task);
            }
        }

        Task[] remaining;
        lock (activeTasks)
        {
            remaining = [.. activeTasks];
        }

        await Task.WhenAll(remaining);
        _logger.LogInformation("Download background worker stopped.");
    }

    private async Task ProcessJobAsync(DownloadJob job, CancellationToken cancellationToken)
    {
        _logger.LogInformation(
            "Processing job {JobId} ({Format}/{Quality}) for {MaskedUrl}",
            job.JobId,
            job.Format,
            job.Quality,
            _ytDlpService.MaskUrlForLogging(job.Url));

        try
        {
            if (string.IsNullOrWhiteSpace(job.Title) || job.Title == "Untitled Video")
            {
                try
                {
                    var metadata = await _ytDlpService.InspectAsync(job.Url, cancellationToken);
                    job.Title = metadata.Title;
                    if (string.IsNullOrWhiteSpace(job.ThumbnailUrl))
                    {
                        job.ThumbnailUrl = metadata.ThumbnailUrl;
                    }
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _logger.LogDebug(ex, "Pre-download metadata lookup failed for job {JobId}", job.JobId);
                }
            }

            await UpdateStatusAsync(job, DownloadStatus.Downloading, cancellationToken);

            var outputPath = await _ytDlpService.DownloadAsync(
                job,
                async update =>
                {
                    var statusChanged = job.Status != update.Status;
                    job.Status = update.Status;
                    job.Progress = update.Progress;
                    job.Speed = update.Speed;
                    job.Eta = update.Eta;

                    if (statusChanged)
                    {
                        await BroadcastAsync("statusChanged", job, cancellationToken);
                    }

                    await BroadcastAsync("progressUpdated", job, cancellationToken);
                },
                cancellationToken);

            job.FilePath = outputPath;
            job.FileSize = _fileStorage.GetFileSize(outputPath);
            job.DownloadFileName = _fileStorage.GetDownloadFileName(job.Title, job.Format, outputPath);
            job.Progress = 100;
            job.Speed = string.Empty;
            job.Eta = "00:00";
            job.Status = DownloadStatus.Completed;

            await PersistHistoryAsync(job);
            await BroadcastAsync("progressUpdated", job, cancellationToken);
            await BroadcastAsync("statusChanged", job, cancellationToken);

            _logger.LogInformation(
                "Completed job {JobId} ({Format}, {FileSize} bytes)",
                job.JobId,
                job.Format,
                job.FileSize);
        }
        catch (Exception ex)
        {
            job.Status = DownloadStatus.Failed;
            job.Speed = string.Empty;
            job.Eta = string.Empty;
            job.ErrorMessage = ex switch
            {
                DownloaderException dex => dex.Message,
                OperationCanceledException => "Download was cancelled.",
                _ => "An unexpected error occurred while downloading this media."
            };

            _logger.LogWarning(
                ex,
                "Failed job {JobId} for {MaskedUrl}: {Reason}",
                job.JobId,
                _ytDlpService.MaskUrlForLogging(job.Url),
                job.ErrorMessage);

            await PersistHistoryAsync(job);
            await BroadcastAsync("statusChanged", job, CancellationToken.None);
        }
    }

    private async Task UpdateStatusAsync(DownloadJob job, DownloadStatus status, CancellationToken cancellationToken)
    {
        job.Status = status;
        await BroadcastAsync("statusChanged", job, cancellationToken);
    }

    private async Task BroadcastAsync(string eventName, DownloadJob job, CancellationToken cancellationToken)
    {
        await _hubContext.Clients.All.SendAsync(
            eventName,
            DownloadProgressPayload.FromJob(job),
            cancellationToken);
    }

    private async Task PersistHistoryAsync(DownloadJob job)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var history = new DownloadHistory
            {
                Id = job.JobId,
                Url = job.Url,
                Title = job.Title,
                ThumbnailUrl = job.ThumbnailUrl,
                Format = job.Format,
                Quality = job.Quality,
                FilePath = job.FilePath ?? string.Empty,
                FileSize = job.FileSize,
                Status = job.Status.ToString(),
                CreatedAt = job.CreatedAt
            };

            dbContext.DownloadHistories.Add(history);
            await dbContext.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to persist history record for job {JobId}", job.JobId);
        }
    }
}
