namespace YoutubeDownloader.Api.Models;

public sealed class DownloadJob
{
    public Guid JobId { get; init; } = Guid.NewGuid();
    public string Url { get; init; } = string.Empty;
    public string Title { get; set; } = "Untitled Video";
    public string ThumbnailUrl { get; set; } = string.Empty;
    public string Format { get; init; } = "video";
    public string Quality { get; init; } = "720p";
    public bool EmbedMetadata { get; init; } = true;
    public DownloadStatus Status { get; set; } = DownloadStatus.Queued;
    public double Progress { get; set; }
    public string Speed { get; set; } = string.Empty;
    public string Eta { get; set; } = string.Empty;
    public string? ErrorMessage { get; set; }
    public string? FilePath { get; set; }
    public string? DownloadFileName { get; set; }
    public long FileSize { get; set; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
}
