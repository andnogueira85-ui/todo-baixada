param(
  [string]$RepoPath = "G:\Meu Drive\ToDo Baixada",
  [string]$SourceDir = "$env:USERPROFILE\Downloads",
  [switch]$Push
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $RepoPath)) {
  throw "Pasta do repositorio nao encontrada: $RepoPath"
}

$targets = @{
  "main.js"         = Join-Path $RepoPath "src\engine\main.js"
  "spriteLoader.js" = Join-Path $RepoPath "src\engine\spriteLoader.js"
  "stagesConfig.js" = Join-Path $RepoPath "src\stages\stagesConfig.js"
}

# 1. Remove arquivos duplicados com sufixo " (1)" dentro do repositorio
Get-ChildItem -Path $RepoPath -Recurse -File | Where-Object {
  $_.BaseName -match " \(\d+\)$"
} | ForEach-Object {
  Remove-Item -LiteralPath $_.FullName -Force
  Write-Host "Removida duplicata no repo: $($_.FullName)" -ForegroundColor Yellow
}

# 2. Copia a versao mais recente de cada arquivo (procurando em SourceDir e dentro do RepoPath)
foreach ($name in $targets.Keys) {
  $base = [System.IO.Path]::GetFileNameWithoutExtension($name)
  $ext  = [System.IO.Path]::GetExtension($name)
  $dest = $targets[$name]

  $candidates = @()
  if (Test-Path $SourceDir) {
    $candidates += Get-ChildItem -Path $SourceDir -Filter "$base*$ext" -File -ErrorAction SilentlyContinue
  }
  $candidates += Get-ChildItem -Path $RepoPath -Recurse -Filter "$base*$ext" -File -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -ne $dest }

  $latest = $candidates | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($latest) {
    New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null
    Copy-Item -LiteralPath $latest.FullName -Destination $dest -Force
    Write-Host "Atualizado: $dest  <--  $($latest.FullName)" -ForegroundColor Green

    # Apaga copias extras com mesmo nome base para nao deixar lixo no Drive
    foreach ($dup in $candidates) {
      if (Test-Path -LiteralPath $dup.FullName) {
        Remove-Item -LiteralPath $dup.FullName -Force
      }
    }
  } else {
    Write-Host "Aviso: nenhum arquivo novo encontrado para $name (mantendo atual em $dest)" -ForegroundColor DarkYellow
  }
}

# 3. Git status / commit / push opcional
Push-Location $RepoPath
try {
  git add .
  $status = git status --porcelain
  if ($status) {
    git commit -m "Atualiza cenarios, sprites 2.5D e limpeza de duplicatas"
    if ($Push) {
      git push origin main
    }
  } else {
    Write-Host "Nenhuma alteracao pendente no Git." -ForegroundColor Cyan
  }
} finally {
  Pop-Location
}
