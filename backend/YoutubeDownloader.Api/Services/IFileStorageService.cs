namespace YoutubeDownloader.Api.Services;

public interface IFileStorageService
{
    string DownloadsDirectory { get; }
    string SanitizeFileName(string rawName, string fallback = "youtube-media");
    string BuildUniqueBasePath(string title, Guid jobId);
    string GetDownloadFileName(string title, string format, string actualFilePath);
    bool FileExists(string? storedFilePath);
    long GetFileSize(string? storedFilePath);
    Stream OpenReadStream(string storedFilePath);
    void DeleteFileIfExists(string? storedFilePath);
    void CleanupTemporaryFiles(string basePath, string? keepFilePath = null);
}
