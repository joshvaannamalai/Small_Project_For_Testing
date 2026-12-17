using Microsoft.AspNetCore.SignalR;
using YoutubeDownloader.Api.BackgroundJobs;
using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.Hubs;

public sealed record DownloadProgressPayload(
    Guid JobId,
    string Title,
    string ThumbnailUrl,
    string Status,
    double Progress,
    string Speed,
    string Eta,
    string Format,
    string Quality,
    string? ErrorMessage,
    long FileSize)
{
    public static DownloadProgressPayload FromJob(DownloadJob job) =>
        new(
            job.JobId,
            job.Title,
            job.ThumbnailUrl,
            job.Status.ToString(),
            job.Progress,
            job.Speed,
            job.Eta,
            job.Format,
            job.Quality,
            job.ErrorMessage,
            job.FileSize);
}

public sealed class DownloadProgressHub(DownloadQueue queue) : Hub
{
    public Task<IReadOnlyList<DownloadProgressPayload>> GetQueueSnapshot()
    {
        var jobs = queue.GetAllJobs()
            .OrderByDescending(j => j.CreatedAt)
            .Select(DownloadProgressPayload.FromJob)
            .ToList();

        return Task.FromResult<IReadOnlyList<DownloadProgressPayload>>(jobs);
    }

    public async Task RemoveJob(Guid jobId)
    {
        if (queue.RemoveJob(jobId))
        {
            await Clients.All.SendAsync("jobRemoved", new { jobId });
        }
    }

    public async Task ClearCompleted()
    {
        var removedIds = queue.ClearCompleted();
        if (removedIds.Count > 0)
        {
            await Clients.All.SendAsync("clearCompleted", new { jobIds = removedIds });
        }
    }
}
