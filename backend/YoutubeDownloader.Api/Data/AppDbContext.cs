using Microsoft.EntityFrameworkCore;
using YoutubeDownloader.Api.Models;

namespace YoutubeDownloader.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<DownloadHistory> DownloadHistories => Set<DownloadHistory>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<DownloadHistory>(entity =>
        {
            entity.HasKey(e => e.Id);

            entity.Property(e => e.Url).IsRequired().HasMaxLength(2048);
            entity.Property(e => e.Title).IsRequired().HasMaxLength(500);
            entity.Property(e => e.ThumbnailUrl).HasMaxLength(2048);
            entity.Property(e => e.Format).IsRequired().HasMaxLength(20);
            entity.Property(e => e.Quality).IsRequired().HasMaxLength(30);
            entity.Property(e => e.FilePath).HasMaxLength(1024);
            entity.Property(e => e.Status).IsRequired().HasMaxLength(30);
            entity.Property(e => e.CreatedAt).IsRequired();

            entity.HasIndex(e => e.CreatedAt);
            entity.HasIndex(e => e.Format);
        });
    }
}
