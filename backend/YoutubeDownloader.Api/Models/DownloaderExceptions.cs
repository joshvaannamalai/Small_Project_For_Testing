namespace YoutubeDownloader.Api.Models;

public abstract class DownloaderException(string message, int statusCode, string title) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Title { get; } = title;
}

public sealed class InvalidMediaUrlException(string message)
    : DownloaderException(message, StatusCodes.Status400BadRequest, "Invalid YouTube URL");

public sealed class MediaUnavailableException(string message)
    : DownloaderException(message, StatusCodes.Status422UnprocessableEntity, "Media Unavailable");

public sealed class ToolMissingException(string toolName, string message)
    : DownloaderException(message, StatusCodes.Status503ServiceUnavailable, $"{toolName} Not Installed")
{
    public string ToolName { get; } = toolName;
}

public sealed class MediaProcessException(string message)
    : DownloaderException(message, StatusCodes.Status502BadGateway, "Media Processing Failed");

public sealed class ResourceNotFoundException(string message)
    : DownloaderException(message, StatusCodes.Status404NotFound, "Resource Not Found");
