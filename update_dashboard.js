const fs = require('fs');
const path = require('path');

// 要执行的脚本路径
const analyzeScript = path.join(__dirname, 'analyze_all_json.js');
const dashboardPath = path.join(__dirname, 'dashboard.html');
const dashboardExternalPath = path.join(__dirname, 'dashboard_external.html');

console.log(`\n================================`);
console.log(`HXAgent 定时数据更新任务已启动`);
console.log(`执行时间: ${new Date().toLocaleString('zh-CN')}`);
console.log(`分析脚本: ${analyzeScript}`);
console.log(`================================\n`);

try {
    // 1. 运行数据分析脚本 (它会连接数据库生成新的 analysis_result_v2.json)
    console.log('开始从数据库拉取最新数据并分析...');
    const { execSync } = require('child_process');
    
    // 执行分析脚本，将当前目录设置为脚本所在目录，防止路径错误
    execSync(`node "${analyzeScript}"`, { 
        stdio: 'inherit',
        cwd: __dirname
    });
    console.log('数据分析完成。');

    // 读取新生成的 JSON 数据并将其转换成合适的格式注入到看板
    const resultPath = path.join(__dirname, 'analysis_result_v2.json');
    if (!fs.existsSync(resultPath)) {
        throw new Error(`找不到分析结果文件: ${resultPath}`);
    }
    
    const newData = fs.readFileSync(resultPath, 'utf8');
    
    // 更新页面上的生成时间
    const now = new Date();
    const dateString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    // 更新内外两个看板文件
    const pathsToUpdate = [dashboardPath, dashboardExternalPath];
    for (const targetPath of pathsToUpdate) {
        if (!fs.existsSync(targetPath)) {
            console.warn(`[警告] 找不到看板文件: ${targetPath}`);
            continue;
        }
        
        let htmlContent = fs.readFileSync(targetPath, 'utf8');
        
        // 我们寻找 `const data = {` 开始的部分，替换掉它的整个声明
        const regex = /const data = {[\s\S]*?};\n/;
        const replacement = `const data = ${newData};\n`;
        
        htmlContent = htmlContent.replace(regex, replacement);
        htmlContent = htmlContent.replace(/<p>数据生成时间: .*?<\/p>/, `<p>数据生成时间: ${dateString}</p>`);
        
        // 写回更新后的 HTML
        fs.writeFileSync(targetPath, htmlContent, 'utf8');
        console.log(`✅ 成功！看板数据已更新: ${targetPath}`);
    }

} catch (error) {
    console.error(`\n❌ 任务执行失败:`, error.message);
    process.exit(1);
}
