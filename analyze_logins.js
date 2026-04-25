const fs = require('fs');

const usersPath = 'users_202604241438.csv';
const loginAuditsPath = 'login_audits_202604241501.csv';

function parseCSV(content) {
    const lines = content.split('\n').filter(line => line.trim() !== '');
    if (lines.length === 0) return [];
    
    // A simple CSV parser assuming no commas inside quoted strings for these files or handling it roughly
    // Better to handle basic quotes
    const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
        let currentLine = lines[i];
        let values = [];
        let inQuotes = false;
        let currentValue = '';
        
        for (let char of currentLine) {
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                values.push(currentValue);
                currentValue = '';
            } else {
                currentValue += char;
            }
        }
        values.push(currentValue);
        
        const row = {};
        for (let j = 0; j < headers.length; j++) {
            row[headers[j]] = values[j] ? values[j].replace(/^"|"$/g, '').trim() : '';
        }
        data.push(row);
    }
    return data;
}

try {
    const usersContent = fs.readFileSync(usersPath, 'utf8');
    const loginAuditsContent = fs.readFileSync(loginAuditsPath, 'utf8');

    const users = parseCSV(usersContent);
    const loginAudits = parseCSV(loginAuditsContent);

    // Create user map
    const userMap = {};
    users.forEach(u => {
        userMap[u.id] = u;
    });

    console.log("============== 数据概览 ==============");
    console.log(`用户表记录数: ${users.length}`);
    console.log(`登录审计表记录数: ${loginAudits.length}`);

    // Filter out healthcheck
    const validAudits = loginAudits.filter(a => a.username !== 'healthcheck');
    console.log(`排除healthcheck后的实际登录记录数: ${validAudits.length}\n`);

    console.log("============== 1. 整体登录状态分析 ==============");
    const statusCounts = {};
    const reasonCounts = {};
    validAudits.forEach(a => {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
        if (a.status !== 'success' && a.reason) {
            reasonCounts[a.reason] = (reasonCounts[a.reason] || 0) + 1;
        }
    });

    for (const [status, count] of Object.entries(statusCounts)) {
        console.log(` - ${status}: ${count} 次 (${((count / validAudits.length) * 100).toFixed(2)}%)`);
    }

    if (Object.keys(reasonCounts).length > 0) {
        console.log("\n[失败原因分析]");
        for (const [reason, count] of Object.entries(reasonCounts)) {
            console.log(` - ${reason}: ${count} 次`);
        }
    }

    console.log("\n============== 2. 登录来源分析 ==============");
    const sourceCounts = {};
    validAudits.forEach(a => {
        const src = a.source || 'unknown';
        sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    });
    for (const [source, count] of Object.entries(sourceCounts)) {
        console.log(` - ${source}: ${count} 次`);
    }

    console.log("\n============== 3. 部门与角色活跃度分析 ==============");
    const deptCounts = {};
    const roleCounts = {};
    validAudits.forEach(a => {
        const user = userMap[a.user_id];
        const dept = user && user.department ? user.department : '未知部门';
        const role = user && user.role ? user.role : '未知角色';
        
        deptCounts[dept] = (deptCounts[dept] || 0) + 1;
        roleCounts[role] = (roleCounts[role] || 0) + 1;
    });

    console.log("[各部门登录次数 Top 10]");
    Object.entries(deptCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([dept, count]) => {
        console.log(` - ${dept}: ${count} 次`);
    });

    console.log("\n[各角色登录次数]");
    Object.entries(roleCounts).sort((a, b) => b[1] - a[1]).forEach(([role, count]) => {
        console.log(` - ${role}: ${count} 次`);
    });

    console.log("\n============== 4. 用户活跃度分析 ==============");
    const uniqueUsers = new Set(validAudits.map(a => a.username)).size;
    const activeUsersTotal = users.filter(u => u.status === 'active').length;
    console.log(`有登录记录的用户数: ${uniqueUsers} / 激活用户总数: ${activeUsersTotal}`);

    const userLoginCounts = {};
    validAudits.forEach(a => {
        const user = userMap[a.user_id];
        const name = user && user.real_name ? user.real_name : a.username;
        userLoginCounts[name] = (userLoginCounts[name] || 0) + 1;
    });

    console.log("\n[最活跃用户 Top 10]");
    Object.entries(userLoginCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([name, count]) => {
        console.log(` - ${name}: ${count} 次`);
    });

    console.log("\n============== 5. 登录时间趋势 ==============");
    const dateCounts = {};
    const hourCounts = {};
    validAudits.forEach(a => {
        if (a.created_at) {
            const dateObj = new Date(a.created_at);
            if (!isNaN(dateObj)) {
                const dateStr = dateObj.toISOString().split('T')[0];
                const hour = dateObj.getHours();
                dateCounts[dateStr] = (dateCounts[dateStr] || 0) + 1;
                hourCounts[hour] = (hourCounts[hour] || 0) + 1;
            }
        }
    });

    const dates = Object.keys(dateCounts).sort();
    if (dates.length > 0) {
        console.log(`登录日期范围: ${dates[0]} 至 ${dates[dates.length - 1]}`);
        console.log("[每日登录次数统计]");
        dates.forEach(d => {
            console.log(` - ${d}: ${dateCounts[d]} 次`);
        });
    }

    console.log("\n[登录高峰时段分布]");
    Object.keys(hourCounts).sort((a, b) => Number(a) - Number(b)).forEach(h => {
        console.log(` - ${h.padStart(2, '0')}点: ${hourCounts[h]} 次`);
    });

} catch (e) {
    console.error("Error analyzing:", e);
}
