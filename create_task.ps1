Set-ExecutionPolicy Bypass -Scope Process -Force
$action = New-ScheduledTaskAction -Execute "node" -Argument "c:\Users\PC\Desktop\HX工作目录\20260424\HXAgent员工使用情况分析\AIchatlogs\update_dashboard.js" -WorkingDirectory "c:\Users\PC\Desktop\HX工作目录\20260424\HXAgent员工使用情况分析\AIchatlogs"
$trigger = New-ScheduledTaskTrigger -Daily -At 8am
Register-ScheduledTask -Action $action -Trigger $trigger -TaskName "HXAgentDashboardUpdate" -Description "Update Dashboard Daily at 8 AM" -User "SYSTEM" -RunLevel Highest
Write-Output "Task created successfully. Dashboard will be updated daily at 8:00 AM."