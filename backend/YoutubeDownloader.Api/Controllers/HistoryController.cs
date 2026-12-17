using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using YoutubeDownloader.Api.Data;
using YoutubeDownloader.Api.DTOs;
using YoutubeDownloader.Api.Models;
using YoutubeDownloader.Api.Services;

namespace YoutubeDownloader.Api.Controllers;

[ApiController]
[Route("api/history")]
public sealed class HistoryController(
    AppDbContext dbContext,
    IFileStorageService fileStorage,
    ILogger<HistoryController> logger) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PagedResult<HistoryItemDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<HistoryItemDto>>> GetHistory(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string format = "all",
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var query = dbContext.DownloadHistories.AsNoTracking().AsQueryable();

        var normalizedFormat = format.Trim().ToLowerInvariant();
        if (normalizedFormat is "video" or "mp3")
        {
            query = query.Where(h => h.Format.ToLower() == normalizedFormat);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(h =>
                h.Title.ToLower().Contains(term) ||
                h.Url.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var records = await query
            .OrderByDescending(h => h.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = records.Select(h => new HistoryItemDto
        {
            Id = h.Id,
            Url = h.Url,
            Title = h.Title,
            ThumbnailUrl = h.ThumbnailUrl,
            Format = h.Format,
            Quality = h.Quality,
            FileSize = h.FileSize,
            Status = h.Status,
            CreatedAt = h.CreatedAt,
            FileAvailable = string.Equals(h.Status, DownloadStatus.Completed.ToString(), StringComparison.OrdinalIgnoreCase)
                && fileStorage.FileExists(h.FilePath)
        }).ToList();

        return Ok(new PagedResult<HistoryItemDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        });
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteHistory(
        Guid id,
        [FromQuery] bool deleteFile = true,
        CancellationToken cancellationToken = default)
    {
        var item = await dbContext.DownloadHistories
            .FirstOrDefaultAsync(h => h.Id == id, cancellationToken);

        if (item is null)
        {
            throw new ResourceNotFoundException("History item not found.");
        }

        if (deleteFile && !string.IsNullOrWhiteSpace(item.FilePath))
        {
            fileStorage.DeleteFileIfExists(item.FilePath);
        }

        dbContext.DownloadHistories.Remove(item);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Deleted history record {HistoryId} (deleteFile={DeleteFile})", id, deleteFile);
        return NoContent();
    }
}
