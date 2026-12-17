namespace YoutubeDownloader.Api.DTOs;

public sealed class HistoryItemDto
{
    public Guid Id { get; set; }
    public string Url { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ThumbnailUrl { get; set; } = string.Empty;
    public string Format { get; set; } = string.Empty;
    public string Quality { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public bool FileAvailable { get; set; }
}
