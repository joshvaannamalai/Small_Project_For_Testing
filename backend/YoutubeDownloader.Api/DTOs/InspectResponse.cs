namespace YoutubeDownloader.Api.DTOs;

public sealed class InspectResponse
{
    public string Title { get; set; } = string.Empty;
    public string ThumbnailUrl { get; set; } = string.Empty;
    public string Channel { get; set; } = string.Empty;
    public int DurationSeconds { get; set; }
    public List<string> VideoQualities { get; set; } = [];
    public List<string> AudioBitrates { get; set; } = [];
}
