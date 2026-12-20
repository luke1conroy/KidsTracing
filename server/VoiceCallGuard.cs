using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

sealed record ActiveVoiceCall(string Id, DateTimeOffset Expires);
sealed class VoiceCallGuard(IHttpClientFactory factory, ILogger<VoiceCallGuard> logger) : BackgroundService
{
    readonly SemaphoreSlim mutex = new(1);
    readonly string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MandarinLab", "active-voice.json");
    public static bool ValidId(string? id) => id is not null && id.StartsWith("rtc_") && id.Length <= 200 && id.All(c => char.IsAsciiLetterOrDigit(c) || c == '_' || c == '-');
    public async Task<bool> IsFreeAsync(CancellationToken ct)
    {
        await mutex.WaitAsync(ct);
        try { return !File.Exists(file); }
        finally { mutex.Release(); }
    }
    public async Task RegisterAsync(string id)
    {
        if (!ValidId(id)) throw new ArgumentException("Invalid provider call ID");
        await mutex.WaitAsync();
        try {
            Directory.CreateDirectory(Path.GetDirectoryName(file)!);
            if (File.Exists(file)) throw new IOException("Previous call not cleared");
            await File.WriteAllTextAsync(file + ".tmp", JsonSerializer.Serialize(new ActiveVoiceCall(id, DateTimeOffset.UtcNow.AddMinutes(5))));
            File.Move(file + ".tmp", file);
        } finally { mutex.Release(); }
    }
    public async Task<bool> HangupAsync(string id, CancellationToken ct)
    {
        var key = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
        if (!ValidId(id) || string.IsNullOrWhiteSpace(key)) return false;
        using var request = new HttpRequestMessage(HttpMethod.Post, $"v1/realtime/calls/{id}/hangup");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        using var response = await factory.CreateClient("tutor").SendAsync(request, ct);
        return response.IsSuccessStatusCode || response.StatusCode == HttpStatusCode.NotFound;
    }
    public async Task<bool> EndAsync(string? id, bool expiredOnly, CancellationToken ct)
    {
        await mutex.WaitAsync(ct);
        try {
            if (!File.Exists(file)) return true;
            var call = JsonSerializer.Deserialize<ActiveVoiceCall>(await File.ReadAllTextAsync(file, ct)) ?? throw new JsonException();
            if (!ValidId(call.Id)) throw new JsonException();
            if (id is not null && id != call.Id) return false;
            if (expiredOnly && call.Expires > DateTimeOffset.UtcNow) return false;
            if (!await HangupAsync(call.Id, ct)) return false;
            File.Delete(file);
            return true;
        } finally { mutex.Release(); }
    }
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(5));
        try {
            while (await timer.WaitForNextTickAsync(stoppingToken)) {
                try { await EndAsync(null, true, stoppingToken); }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested) { logger.LogWarning("Voice cleanup failed ({Type}); retrying.", ex.GetType().Name); }
            }
        } catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) {}
    }
    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        try { await EndAsync(null, false, cancellationToken); }
        catch (Exception ex) { logger.LogWarning("Voice shutdown cleanup failed ({Type}); state retained.", ex.GetType().Name); }
        await base.StopAsync(cancellationToken);
    }
}
