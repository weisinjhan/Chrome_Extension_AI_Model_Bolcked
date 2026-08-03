[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 17831
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSEdition -ne "Desktop" -or $PSVersionTable.PSVersion -lt [Version]"5.1") {
    throw "This POC requires Windows PowerShell 5.1 (powershell.exe) on Windows 10 or Windows 11."
}

$bindAddress = [System.Net.IPAddress]::Loopback
$listener = [System.Net.Sockets.TcpListener]::new($bindAddress, $Port)
$utf8 = [System.Text.UTF8Encoding]::new($false)
$maxHeaderBytes = 16384
$maxBodyBytes = 4096
$maxAddresses = 20
$dnsTimeoutMs = 2000

function Write-HttpJsonResponse {
    param(
        [Parameter(Mandatory)]
        [System.Net.Sockets.NetworkStream]$Stream,
        [Parameter(Mandatory)]
        [int]$StatusCode,
        [Parameter(Mandatory)]
        [string]$StatusText,
        [Parameter(Mandatory)]
        [object]$Body,
        [hashtable]$AdditionalHeaders = @{}
    )

    $json = $Body | ConvertTo-Json -Compress -Depth 5
    $bodyBytes = $utf8.GetBytes($json)
    $headers = @(
        "HTTP/1.1 $StatusCode $StatusText"
        "Content-Type: application/json; charset=utf-8"
        "Content-Length: $($bodyBytes.Length)"
        "Cache-Control: no-store"
        "X-Content-Type-Options: nosniff"
        "Connection: close"
    )
    foreach ($headerName in $AdditionalHeaders.Keys) {
        $headers += "${headerName}: $($AdditionalHeaders[$headerName])"
    }
    $headers = (@($headers) + @("", "")) -join "`r`n"
    $headerBytes = $utf8.GetBytes($headers)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    $Stream.Write($bodyBytes, 0, $bodyBytes.Length)
    $Stream.Flush()
}

function Read-HttpRequest {
    param(
        [Parameter(Mandatory)]
        [System.Net.Sockets.NetworkStream]$Stream
    )

    $buffer = [byte[]]::new(1024)
    $received = [System.Collections.Generic.List[byte]]::new()
    $headerEnd = -1

    while ($headerEnd -lt 0) {
        $read = $Stream.Read($buffer, 0, $buffer.Length)
        if ($read -le 0) {
            throw "Connection closed before the HTTP headers were complete."
        }

        for ($index = 0; $index -lt $read; $index++) {
            $received.Add($buffer[$index])
        }

        if ($received.Count -gt ($maxHeaderBytes + $maxBodyBytes)) {
            throw "HTTP request exceeded the allowed size."
        }

        if ($received.Count -ge 4) {
            for ($index = [Math]::Max(0, $received.Count - $read - 3); $index -le ($received.Count - 4); $index++) {
                if ($received[$index] -eq 13 -and
                    $received[$index + 1] -eq 10 -and
                    $received[$index + 2] -eq 13 -and
                    $received[$index + 3] -eq 10) {
                    $headerEnd = $index + 4
                    break
                }
            }
        }

        if ($headerEnd -lt 0 -and $received.Count -gt $maxHeaderBytes) {
            throw "HTTP headers exceeded the allowed size."
        }
    }

    $headerBytes = $received.GetRange(0, $headerEnd).ToArray()
    $headerText = [System.Text.Encoding]::ASCII.GetString($headerBytes)
    $headerLines = $headerText.Split(@("`r`n"), [System.StringSplitOptions]::None)
    $requestParts = $headerLines[0].Split(" ")
    if ($requestParts.Length -ne 3) {
        throw "Invalid HTTP request line."
    }

    $headers = @{}
    foreach ($line in $headerLines[1..($headerLines.Length - 1)]) {
        if ([string]::IsNullOrWhiteSpace($line)) {
            continue
        }
        $separator = $line.IndexOf(":")
        if ($separator -le 0) {
            throw "Invalid HTTP header."
        }
        $name = $line.Substring(0, $separator).Trim().ToLowerInvariant()
        $value = $line.Substring($separator + 1).Trim()
        $headers[$name] = $value
    }

    $contentLength = 0
    if ($headers.ContainsKey("content-length")) {
        if (-not [int]::TryParse($headers["content-length"], [ref]$contentLength) -or
            $contentLength -lt 0 -or
            $contentLength -gt $maxBodyBytes) {
            throw "Invalid Content-Length."
        }
    }

    $bodyBytes = [System.Collections.Generic.List[byte]]::new()
    if ($received.Count -gt $headerEnd) {
        $bodyBytes.AddRange($received.GetRange($headerEnd, $received.Count - $headerEnd))
    }
    while ($bodyBytes.Count -lt $contentLength) {
        $remaining = $contentLength - $bodyBytes.Count
        $read = $Stream.Read($buffer, 0, [Math]::Min($buffer.Length, $remaining))
        if ($read -le 0) {
            throw "Connection closed before the HTTP body was complete."
        }
        for ($index = 0; $index -lt $read; $index++) {
            $bodyBytes.Add($buffer[$index])
        }
    }

    [PSCustomObject]@{
        Method = $requestParts[0]
        Path = $requestParts[1]
        Headers = $headers
        Body = if ($contentLength -eq 0) { "" } else { $utf8.GetString($bodyBytes.GetRange(0, $contentLength).ToArray()) }
    }
}

function Test-DownloadHostname {
    param([object]$Value)

    if ($Value -isnot [string] -or $Value.Length -lt 1 -or $Value.Length -gt 253) {
        return $false
    }
    if ($Value -match '[\x00-\x20/\\:?#[\]@]') {
        return $false
    }

    $strictIpv4 = ConvertTo-StrictIpv4 -Value $Value
    if ($null -ne $strictIpv4) {
        return $true
    }
    if ($Value -match '^[0-9.]+$') {
        return $false
    }

    if ($Value.EndsWith(".")) {
        $Value = $Value.Substring(0, $Value.Length - 1)
    }
    if ($Value.Length -eq 0) {
        return $false
    }

    foreach ($label in $Value.Split(".")) {
        if ($label.Length -lt 1 -or $label.Length -gt 63 -or
            $label -notmatch '^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$') {
            return $false
        }
    }
    return $true
}

function ConvertTo-StrictIpv4 {
    param([object]$Value)

    if ($Value -isnot [string]) {
        return $null
    }
    $octets = $Value.Split(".")
    if ($octets.Length -ne 4) {
        return $null
    }
    foreach ($octet in $octets) {
        if ($octet -notmatch '^(0|[1-9][0-9]{0,2})$') {
            return $null
        }
        $numericOctet = 0
        if (-not [int]::TryParse($octet, [ref]$numericOctet) -or $numericOctet -gt 255) {
            return $null
        }
    }
    $parsedIp = $null
    if (-not [System.Net.IPAddress]::TryParse($Value, [ref]$parsedIp) -or
        $parsedIp.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
        return $null
    }
    return $parsedIp
}

function Resolve-DownloadHostname {
    param([Parameter(Mandatory)][string]$DownloadHostname)

    $strictIpv4 = ConvertTo-StrictIpv4 -Value $DownloadHostname
    if ($null -ne $strictIpv4) {
        $resolved = @($strictIpv4)
    }
    else {
        try {
            $dnsTask = [System.Net.Dns]::GetHostAddressesAsync($DownloadHostname)
            if (-not $dnsTask.Wait($dnsTimeoutMs)) {
                return [PSCustomObject]@{
                    downloadHostname = $DownloadHostname
                    classification = "unknown"
                    addresses = @()
                    reasonCode = "DNS_RESOLUTION_TIMEOUT"
                }
            }
            $resolved = @($dnsTask.GetAwaiter().GetResult())
        }
        catch {
            return [PSCustomObject]@{
                downloadHostname = $DownloadHostname
                classification = "unknown"
                addresses = @()
                reasonCode = "DNS_RESOLUTION_FAILED"
            }
        }
    }

    $ipv4Addresses = @(
        $resolved |
            Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork } |
            Select-Object -First $maxAddresses -Unique
    )
    if ($ipv4Addresses.Count -eq 0) {
        return [PSCustomObject]@{
            downloadHostname = $DownloadHostname
            classification = "unknown"
            addresses = @()
            reasonCode = "DNS_NO_IPV4_ADDRESSES"
        }
    }

    $hasExternalAddress = $false
    foreach ($address in $ipv4Addresses) {
        $firstOctet = $address.GetAddressBytes()[0]
        if ($firstOctet -ne 10 -and $firstOctet -ne 11) {
            $hasExternalAddress = $true
            break
        }
    }

    [PSCustomObject]@{
        downloadHostname = $DownloadHostname
        classification = if ($hasExternalAddress) { "external" } else { "internal" }
        addresses = @($ipv4Addresses | ForEach-Object { $_.IPAddressToString })
        reasonCode = if ($hasExternalAddress) { "NON_COMPANY_IP_FOUND" } else { "COMPANY_INTERNAL_IPS_ONLY" }
    }
}

function Handle-Client {
    param([Parameter(Mandatory)][System.Net.Sockets.TcpClient]$Client)

    $stream = $null
    try {
        $stream = $Client.GetStream()
        $stream.ReadTimeout = 5000
        $stream.WriteTimeout = 5000
        $request = Read-HttpRequest -Stream $stream
        Write-Host "[$([DateTime]::UtcNow.ToString('o'))] $($request.Method) $($request.Path)"

        if ($request.Method -eq "OPTIONS" -and $request.Path -eq "/api/v1/network/classify") {
            $preflightHeaders = @{
                "Access-Control-Allow-Origin" = "*"
                "Access-Control-Allow-Methods" = "POST, OPTIONS"
                "Access-Control-Allow-Headers" = "Content-Type"
                "Access-Control-Allow-Private-Network" = "true"
                "Access-Control-Max-Age" = "600"
            }
            Write-HttpJsonResponse -Stream $stream -StatusCode 200 -StatusText "OK" -Body ([PSCustomObject]@{
                status = "ok"
            }) -AdditionalHeaders $preflightHeaders
            Write-Host "  -> preflight allowed"
            return
        }

        if ($request.Method -eq "GET" -and $request.Path -eq "/health") {
            Write-HttpJsonResponse -Stream $stream -StatusCode 200 -StatusText "OK" -Body ([PSCustomObject]@{
                status = "ok"
                service = "local-resolver-api"
                version = "0.1.0"
            })
            return
        }

        if ($request.Method -ne "POST" -or $request.Path -ne "/api/v1/network/classify") {
            Write-HttpJsonResponse -Stream $stream -StatusCode 404 -StatusText "Not Found" -Body ([PSCustomObject]@{
                reasonCode = "ROUTE_NOT_FOUND"
            })
            return
        }

        if (-not $request.Headers.ContainsKey("content-type") -or
            -not $request.Headers["content-type"].StartsWith("application/json", [System.StringComparison]::OrdinalIgnoreCase)) {
            Write-HttpJsonResponse -Stream $stream -StatusCode 415 -StatusText "Unsupported Media Type" -Body ([PSCustomObject]@{
                reasonCode = "CONTENT_TYPE_NOT_SUPPORTED"
            })
            return
        }

        try {
            $payload = $request.Body | ConvertFrom-Json
        }
        catch {
            Write-HttpJsonResponse -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Body ([PSCustomObject]@{
                reasonCode = "INVALID_JSON"
            })
            return
        }

        $hostnameProperty = $payload.PSObject.Properties["downloadHostname"]
        if ($null -eq $hostnameProperty -or -not (Test-DownloadHostname -Value $hostnameProperty.Value)) {
            Write-HttpJsonResponse -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Body ([PSCustomObject]@{
                reasonCode = "INVALID_DOWNLOAD_HOSTNAME"
            })
            return
        }

        $hostname = ([string]$hostnameProperty.Value).TrimEnd(".").ToLowerInvariant()
        $result = Resolve-DownloadHostname -DownloadHostname $hostname
        Write-HttpJsonResponse -Stream $stream -StatusCode 200 -StatusText "OK" -Body $result -AdditionalHeaders @{
            "Access-Control-Allow-Origin" = "*"
        }
        Write-Host "  -> hostname=$hostname classification=$($result.classification) addresses=$($result.addresses -join ',') reason=$($result.reasonCode)"
    }
    catch {
        if ($null -ne $stream -and $stream.CanWrite) {
            try {
                Write-HttpJsonResponse -Stream $stream -StatusCode 400 -StatusText "Bad Request" -Body ([PSCustomObject]@{
                    reasonCode = "INVALID_HTTP_REQUEST"
                })
            }
            catch {
                # The client may already have closed the connection.
            }
        }
    }
    finally {
        if ($null -ne $stream) {
            $stream.Dispose()
        }
        $Client.Dispose()
    }
}

try {
    $listener.Start()
    Write-Host "Local Resolver API listening on http://127.0.0.1:$Port"
    Write-Host "Press Ctrl+C to stop."
    while ($true) {
        $client = $listener.AcceptTcpClient()
        Handle-Client -Client $client
    }
}
finally {
    $listener.Stop()
}