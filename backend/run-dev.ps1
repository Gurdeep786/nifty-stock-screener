$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "Compiling Java backend (offline Maven)..." -ForegroundColor Cyan
mvn -o compile
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$m2 = Join-Path $env:USERPROFILE ".m2\repository"
$jars = Get-ChildItem $m2 -Recurse -Filter "*.jar" |
    Where-Object {
        $_.FullName -notmatch "\\org\\apache\\maven\\" -and
        $_.FullName -notmatch "\\org\\codehaus\\plexus\\" -and
        $_.FullName -notmatch "\\junit" -and
        $_.FullName -notmatch "\\mockito" -and
        $_.FullName -notmatch "\\assertj" -and
        $_.FullName -notmatch "\\hamcrest" -and
        $_.FullName -notmatch "\\skyscreamer" -and
        $_.FullName -notmatch "\\jsonassert" -and
        $_.FullName -notmatch "\\xmlunit" -and
        $_.FullName -notmatch "\\org\\springframework\\security\\spring-security-test" -and
        $_.FullName -notmatch "\\org\\springframework\\boot\\spring-boot-test" -and
        $_.Name -notmatch "sources|javadoc"
    } |
    Group-Object { $_.Directory.Parent.FullName } |
    ForEach-Object { $_.Group | Sort-Object Name -Descending | Select-Object -First 1 } |
    ForEach-Object { $_.FullName }

$cp = (Join-Path $PSScriptRoot "target\classes") + ";" + ($jars -join ";")
$argFile = Join-Path $PSScriptRoot "target\java-cp.argfile"
Set-Content -Path $argFile -Value "-cp `"$($cp -replace '\\', '\\\\')`"" -Encoding ASCII

Write-Host "Starting NiftyScreenerApplication (Spring Boot dev profile on port 8081)..." -ForegroundColor Green
java "@$argFile" com.nifty.screener.NiftyScreenerApplication

