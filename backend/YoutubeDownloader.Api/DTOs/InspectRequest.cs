using System.ComponentModel.DataAnnotations;

namespace YoutubeDownloader.Api.DTOs;

public sealed class InspectRequest
{
    [Required(ErrorMessage = "YouTube URL is required.")]
    [MaxLength(2048, ErrorMessage = "URL is too long.")]
    public string Url { get; set; } = string.Empty;
}
