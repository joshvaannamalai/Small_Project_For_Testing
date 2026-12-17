using Microsoft.EntityFrameworkCore;
using YoutubeDownloader.Api.BackgroundJobs;
using YoutubeDownloader.Api.Data;
using YoutubeDownloader.Api.Hubs;
using YoutubeDownloader.Api.Middleware;
using YoutubeDownloader.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddSignalR();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new()
    {
        Title = "YouTube Downloader API",
        Version = "v1",
        Description = "ASP.NET Core Web API for inspecting and downloading authorized YouTube video and MP3 media."
    });
});

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=youtube_downloader.db";

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(connectionString));

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddSingleton<IFileStorageService, FileStorageService>();
builder.Services.AddSingleton<IYtDlpService, YtDlpService>();
builder.Services.AddSingleton<DownloadQueue>();
builder.Services.AddScoped<IMediaDownloaderService, MediaDownloaderService>();
builder.Services.AddHostedService<DownloadWorker>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    dbContext.Database.EnsureCreated();
}

app.UseMiddleware<GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("FrontendPolicy");
app.UseAuthorization();

app.MapControllers();
app.MapHub<DownloadProgressHub>("/hubs/download-progress");

app.Run();
