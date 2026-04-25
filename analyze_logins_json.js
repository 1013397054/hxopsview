const fs = require('fs');

const usersPath = 'users_202604241438.csv';
const loginAuditsPath = 'login_audits_202604241501.csv';

function parseCSV(content) {
    const lines = content.split('\n').filter(line => line.trim() !== '');
    if (lines.length === 0) return [];
    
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

    const userMap = {};
    users.forEach(u => {
        userMap[u.id] = u;
    });

    const validAudits = loginAudits.filter(a => a.username !== 'healthcheck');

    const statusCounts = {};
    const reasonCounts = {};
    validAudits.forEach(a => {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
        if (a.status !== 'success' && a.reason) {
            reasonCounts[a.reason] = (reasonCounts[a.reason] || 0) + 1;
        }
    });

    const sourceCounts = {};
    validAudits.forEach(a => {
        const src = a.source || 'unknown';
        sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    });

    const deptCounts = {};
    const roleCounts = {};
    validAudits.forEach(a => {
        const user = userMap[a.user_id];
        const dept = user && user.department ? user.department : '未知部门';
        const role = user && user.role ? user.role : '未知角色';
        
        deptCounts[dept] = (deptCounts[dept] || 0) + 1;
        roleCounts[role] = (roleCounts[role] || 0) + 1;
    });

    const uniqueUsers = new Set(validAudits.map(a => a.username)).size;
    const activeUsersTotal = users.filter(u => u.status === 'active').length;

    const userLoginCounts = {};
    validAudits.forEach(a => {
        const user = userMap[a.user_id];
        const name = user && user.real_name ? user.real_name : a.username;
        userLoginCounts[name] = (userLoginCounts[name] || 0) + 1;
    });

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

    const result = {
        overview: {
            usersTotal: users.length,
            auditsTotal: loginAudits.length,
            validAuditsTotal: validAudits.length
        },
        status: statusCounts,
        failedReasons: reasonCounts,
        sources: sourceCounts,
        departments: Object.fromEntries(Object.entries(deptCounts).sort((a, b) => b[1] - a[1]).slice(0, 10)),
        roles: roleCounts,
        userActivity: {
            uniqueUsersLoggedIn: uniqueUsers,
            activeUsersTotal: activeUsersTotal,
            topUsers: Object.fromEntries(Object.entries(userLoginCounts).sort((a, b) => b[1] - a[1]).slice(0, 10))
        },
        timeTrend: {
            dates: dateCounts,
            hours: hourCounts
        }
    };

    fs.writeFileSync('analysis_result.json', JSON.stringify(result, null, 2), 'utf8');

} catch (e) {
    console.error("Error analyzing:", e);
}
