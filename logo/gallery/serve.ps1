# Serves the repo to this computer only, so the gallery can read the rig,
# logo/manifest.json and DESIGN.md. Close the window to stop it.
$port = 8642
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path.TrimEnd("\")
$types = @{
  ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"; ".md" = "text/plain; charset=utf-8"
  ".css" = "text/css; charset=utf-8"; ".woff2" = "font/woff2"
  ".svg" = "image/svg+xml"; ".png" = "image/png"; ".ico" = "image/x-icon"
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
try { $listener.Start() } catch {
  Write-Host "The gallery could not start: $($_.Exception.Message)"
  Write-Host "It may already be running in another window."
  Read-Host "Press Enter to close"
  exit 1
}
Write-Host ""
Write-Host "  The gallery is running. Open this address in your browser:"
Write-Host ""
Write-Host "    http://localhost:$port/logo/gallery/"
Write-Host ""
Write-Host "  Leave this window open while you look. Close it to stop."
try {
  while ($listener.IsListening) {
    $wait = $listener.GetContextAsync()
    while (-not $wait.Wait(500)) {}
    $ctx = $wait.Result
    $res = $ctx.Response
    try {
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      $file = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart("/")))
      $inside = $file.StartsWith($root + "\", [StringComparison]::OrdinalIgnoreCase)
      if ($inside -and (Test-Path -LiteralPath $file -PathType Container)) {
        if (-not $path.EndsWith("/")) { $res.Redirect($path + "/"); $res.Close(); continue }
        $file = Join-Path $file "index.html"
      }
      $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
      if ($ctx.Request.HttpMethod -eq "GET" -and $inside -and $type -and (Test-Path -LiteralPath $file -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $res.ContentType = $type
        $res.Headers.Add("Cache-Control", "no-store")
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $res.StatusCode = 404 }
    } catch { $res.StatusCode = 500 }
    $res.Close()
  }
} finally { $listener.Stop() }
