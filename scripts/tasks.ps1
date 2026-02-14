Param(
  [Parameter(Mandatory=$true)]
  [ValidateSet("setup","venv","install","run","run-prod","clean","help")]
  [string]$Task,

  [string]$SecretKey = "dev-only-secret-change-me",
  [int]$Port = 5000
)

$RepoRoot = Split-Path -Parent $PSScriptRoot
$RequirementsFile = Join-Path $RepoRoot "requirements.txt"
$VenvDir = Join-Path $RepoRoot ".venv"
$Py  = Join-Path $VenvDir "Scripts\python.exe"
$Pip = Join-Path $VenvDir "Scripts\pip.exe"
$Gunicorn = Join-Path $VenvDir "Scripts\gunicorn.exe"

function Ensure-Venv {
  if (!(Test-Path $VenvDir)) {
    Write-Host "Creating venv in $VenvDir..."
    py -3 -m venv $VenvDir
  }
  & $Py -m pip install --upgrade pip setuptools wheel | Out-Null
}

function Install-Deps {
  Write-Host "Installing requirements..."
  if (!(Test-Path $RequirementsFile)) {
    throw "requirements.txt not found at $RequirementsFile. Run this script from the repo root or keep scripts/tasks.ps1 in the scripts/ folder."
  }
  & $Pip install -r $RequirementsFile
}

switch ($Task) {
  "help" {
    Write-Host "Tasks:"
    Write-Host "  setup     - create venv + install deps"
    Write-Host "  venv      - create venv"
    Write-Host "  install   - install requirements"
    Write-Host "  run       - run Flask dev server"
    Write-Host "  run-prod  - run gunicorn locally"
    Write-Host "  clean     - remove venv and caches"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\scripts\tasks.ps1 -Task setup"
    Write-Host "  .\scripts\tasks.ps1 -Task run -Port 8000 -SecretKey 'abc'"
    break
  }

  "setup" {
    Ensure-Venv
    Install-Deps
    break
  }

  "venv" {
    Ensure-Venv
    break
  }

  "install" {
    Ensure-Venv
    Install-Deps
    break
  }

  "run" {
    Ensure-Venv
    $env:SECRET_KEY = $SecretKey
    $env:PORT = "$Port"
    Write-Host "Starting Flask dev server on http://127.0.0.1:$Port"
    Push-Location $RepoRoot
    try {
      & $Py -m flask --app app run --host 127.0.0.1 --port $Port --debug
    } finally {
      Pop-Location
    }
    break
  }

  "run-prod" {
    Ensure-Venv
    $env:SECRET_KEY = $SecretKey
    $env:PORT = "$Port"
    Write-Host "Starting gunicorn on http://127.0.0.1:$Port"
    Push-Location $RepoRoot
    try {
      & $Gunicorn -w 2 -b "127.0.0.1:$Port" app:app
    } finally {
      Pop-Location
    }
    break
  }

  "clean" {
    Write-Host "Cleaning..."
    Push-Location $RepoRoot
    try {
      if (Test-Path $VenvDir) { Remove-Item $VenvDir -Recurse -Force }

      $LegacyVenvDir = Join-Path $PSScriptRoot ".venv"
      if (($LegacyVenvDir -ne $VenvDir) -and (Test-Path $LegacyVenvDir)) {
        Remove-Item $LegacyVenvDir -Recurse -Force
      }

      Get-ChildItem -Path $RepoRoot -Recurse -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
      Get-ChildItem -Path $RepoRoot -Recurse -File -Filter "*.pyc" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
      foreach ($d in @(".pytest_cache",".mypy_cache",".ruff_cache")) {
        if (Test-Path (Join-Path $RepoRoot $d)) { Remove-Item (Join-Path $RepoRoot $d) -Recurse -Force }
      }

      Write-Host "Done."
    } finally {
      Pop-Location
    }
    break
  }
}
