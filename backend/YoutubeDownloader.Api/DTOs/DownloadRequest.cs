using System.ComponentModel.DataAnnotations;

namespace YoutubeDownloader.Api.DTOs;

public sealed class DownloadRequest
{
    [Required(ErrorMessage = "YouTube URL is required.")]
    [MaxLength(2048, ErrorMessage = "URL is too long.")]
    public string Url { get; set; } = string.Empty;

    [Required(ErrorMessage = "Download mode is required.")]
    [RegularExpression("^(video|mp3)$", ErrorMessage = "Mode must be either 'video' or 'mp3'.")]
    public string Mode { get; set; } = "video";

    [Required(ErrorMessage = "Quality is required.")]
    [MaxLength(20, ErrorMessage = "Quality value is invalid.")]
    public string Quality { get; set; } = "720p";

    public bool EmbedMetadata { get; set; } = true;

    [MaxLength(300)]
    public string? Title { get; set; }

    [MaxLength(2048)]
    public string? ThumbnailUrl { get; set; }
}
