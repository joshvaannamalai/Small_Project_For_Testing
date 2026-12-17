namespace YoutubeDownloader.Api.Models;

public enum DownloadStatus
{
    Queued,
    Downloading,
    Converting,
    Completed,
    Failed
}
