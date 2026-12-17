using Microsoft.AspNetCore.Mvc;
using YoutubeDownloader.Api.DTOs;
using YoutubeDownloader.Api.Hubs;
using YoutubeDownloader.Api.Services;

namespace YoutubeDownloader.Api.Controllers;

[ApiController]
[Route("api/media")]
public sealed class MediaController(IMediaDownloaderService mediaService) : ControllerBase
{
    [HttpPost("inspect")]
    [ProducesResponseType<InspectResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<InspectResponse>> Inspect(
        [FromBody] InspectRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediaService.InspectAsync(request.Url, cancellationToken);
        return Ok(result);
    }

    [HttpPost("download")]
    [ProducesResponseType<DownloadResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<DownloadResponse>> StartDownload(
        [FromBody] DownloadRequest request,
        CancellationToken cancellationToken)
    {
        var result = await mediaService.QueueDownloadAsync(request, cancellationToken);
        return Ok(result);
    }

    [HttpGet("file/{jobId:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadFile(Guid jobId, CancellationToken cancellationToken)
    {
        var fileResult = await mediaService.OpenCompletedFileAsync(jobId, cancellationToken);
        return File(
            fileResult.FileStream,
            fileResult.ContentType,
            fileResult.DownloadFileName,
            enableRangeProcessing: true);
    }

    [HttpGet("queue")]
    [ProducesResponseType<IReadOnlyList<DownloadProgressPayload>>(StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<DownloadProgressPayload>> GetQueue()
    {
        return Ok(mediaService.GetQueueSnapshot());
    }

    [HttpDelete("queue/{jobId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveQueueJob(Guid jobId, CancellationToken cancellationToken)
    {
        var removed = await mediaService.RemoveQueueJobAsync(jobId, cancellationToken);
        if (!removed)
        {
            return NotFound(new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Queue Item Not Found",
                Detail = "The requested download job is no longer in the queue."
            });
        }

        return NoContent();
    }

    [HttpPost("queue/clear-completed")]
    [ProducesResponseType<IReadOnlyList<Guid>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<Guid>>> ClearCompleted(CancellationToken cancellationToken)
    {
        var cleared = await mediaService.ClearCompletedQueueJobsAsync(cancellationToken);
        return Ok(cleared);
    }
}
