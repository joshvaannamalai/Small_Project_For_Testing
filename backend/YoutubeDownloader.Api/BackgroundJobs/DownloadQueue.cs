using System.Collections.Concurrent;
using System.Threading.Channels;
using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.BackgroundJobs;

public sealed class DownloadQueue
{
    private readonly Channel<DownloadJob> _channel = Channel.CreateUnbounded<DownloadJob>(
        new UnboundedChannelOptions
        {
            SingleReader = false,
            SingleWriter = false
        });

    private readonly ConcurrentDictionary<Guid, DownloadJob> _jobs = new();

    public async ValueTask EnqueueAsync(DownloadJob job, CancellationToken cancellationToken)
    {
        _jobs[job.JobId] = job;
        await _channel.Writer.WriteAsync(job, cancellationToken);
    }

    public ValueTask<DownloadJob> DequeueAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAsync(cancellationToken);

    public bool TryGetJob(Guid jobId, out DownloadJob? job) =>
        _jobs.TryGetValue(jobId, out job);

    public IReadOnlyCollection<DownloadJob> GetAllJobs() =>
        _jobs.Values.ToArray();

    public bool RemoveJob(Guid jobId) =>
        _jobs.TryRemove(jobId, out _);

    public IReadOnlyList<Guid> ClearCompleted()
    {
        var completedIds = _jobs.Values
            .Where(j => j.Status is DownloadStatus.Completed or DownloadStatus.Failed)
            .Select(j => j.JobId)
            .ToList();

        foreach (var id in completedIds)
        {
            _jobs.TryRemove(id, out _);
        }

        return completedIds;
    }
}
