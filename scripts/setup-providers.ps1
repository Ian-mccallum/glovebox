[CmdletBinding()]
param(
    [ValidateSet('Both', 'Maps', 'Spotify')]
    [string]$Provider = 'Both',
    [switch]$Open
)

$ErrorActionPreference = 'Stop'

if ($Provider -in 'Both', 'Maps') {
    Write-Host 'Google Maps: sign in with a personal Google account and select Get a Demo Key.'
    Write-Host 'https://console.cloud.google.com/google/maps-hosted/tos'
    if ($Open) { Start-Process 'https://console.cloud.google.com/google/maps-hosted/tos' }
    $secureKey = Read-Host 'Paste the Google Maps key (hidden), or press Enter to skip' -AsSecureString
    if ($secureKey.Length) {
        $mapsKey = [System.Net.NetworkCredential]::new('', $secureKey).Password.Trim()
        if ($mapsKey) {
            [Environment]::SetEnvironmentVariable('GOOGLE_ROUTES_API_KEY', $mapsKey, 'User')
            $env:GOOGLE_ROUTES_API_KEY = $mapsKey
            Write-Host 'Google Maps key saved for your Windows account.'
        }
        Remove-Variable mapsKey
    }
    $secureKey.Dispose()
}

if ($Provider -in 'Both', 'Spotify') {
    Write-Host 'Spotify: open or create your Web API app and register this redirect URI.'
    Write-Host 'http://127.0.0.1:4321/callback'
    Write-Host 'https://developer.spotify.com/dashboard'
    if ($Open) { Start-Process 'https://developer.spotify.com/dashboard' }
    $spotifyId = (Read-Host 'Paste the public Client ID, or press Enter to skip').Trim()
    if ($spotifyId) {
        if ($spotifyId -notmatch '^[a-fA-F0-9]{32}$') { throw 'Use the 32-character Client ID from the Spotify app settings.' }
        [Environment]::SetEnvironmentVariable('PUBLIC_SPOTIFY_CLIENT_ID', $spotifyId, 'User')
        $env:PUBLIC_SPOTIFY_CLIENT_ID = $spotifyId
        Write-Host 'Spotify Client ID saved. Open Spotify Premium on the playback device and play any track.'
    }
}

Write-Host 'Restart the Glovebox dev server in a new terminal to pick up saved settings.'
