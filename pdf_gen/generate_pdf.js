const puppeteer = require('puppeteer-core');
const path = require('path');

(async () => {
    try {
        const browser = await puppeteer.launch({
            executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            headless: 'new',
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        
        // 目标HTML文件的绝对路径
        const htmlPath = path.resolve('..', 'dashboard.html');
        
        console.log(`正在打开: file://${htmlPath}`);
        
        // 使用 file:// 协议打开本地文件
        await page.goto(`file://${htmlPath}`, {
            waitUntil: 'networkidle0', // 等待网络空闲，确保ECharts等资源加载完毕
            timeout: 60000
        });

        // 稍微等待一下确保动画渲染完成
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // 设置导出的PDF路径，导出到上一级目录
        const pdfPath = path.resolve('..', 'dashboard.pdf');
        
        console.log('正在生成PDF...');
        await page.pdf({
            path: pdfPath,
            format: 'A4',
            printBackground: true, // 打印背景色
            margin: {
                top: '40px',
                bottom: '40px',
                left: '20px',
                right: '20px'
            }
        });
        
        console.log(`PDF已成功保存到: ${pdfPath}`);
        await browser.close();
    } catch (error) {
        console.error('生成PDF时出错:', error);
        process.exit(1);
    }
})();