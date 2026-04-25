@echo off
chcp 65001 > nul
echo ========================================================
echo HXAgent Dashboard 手动更新工具
echo ========================================================
echo 正在连接数据库并更新看板数据，请稍候...
echo.

node "%~dp0update_dashboard.js"

echo.
echo 更新完成！您可以打开 dashboard.html 查看最新数据。
pause