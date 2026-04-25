const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const { Client } = require('pg');

const baseDir = __dirname;
const feedbackPath = path.join(baseDir, 'AI问题收集.xlsx');

const dbConfig = {
    user: 'postgres',
    password: 'difyai123456',
    host: '192.168.100.230',
    port: 5432,
    database: 'hxops_db' // updated database name
};

(async () => {
    try {
        const client = new Client(dbConfig);
        await client.connect();
        
        console.log('Connected to PostgreSQL database (hxops_db).');

        const usersRes = await client.query('SELECT * FROM public.users');
        const loginAuditsRes = await client.query('SELECT * FROM public.login_audits');
        const chatLogsRes = await client.query('SELECT * FROM public.chat_logs');
        const agentsRes = await client.query('SELECT * FROM public.agents');

        const users = usersRes.rows;
        const loginAudits = loginAuditsRes.rows;
        const chatLogs = chatLogsRes.rows;
        const agents = agentsRes.rows;
        
        await client.end();
        console.log('Database queries completed.');

        const workbook = xlsx.readFile(feedbackPath);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const feedback = xlsx.utils.sheet_to_json(sheet, { raw: false });

        const userMap = {};
        users.forEach(u => { userMap[u.id] = u; });

        const agentMap = {};
        agents.forEach(a => { agentMap[a.id] = a; });

        // --- Logins Analysis ---
        const validAudits = loginAudits.filter(a => a.username !== 'healthcheck');
        const statusCounts = {};
        const reasonCounts = {};
        const sourceCounts = {};
        const deptCounts = {};
        const roleCounts = {};
        const userLoginCounts = {};
        const dateCounts = {};
        const hourCounts = {};

        validAudits.forEach(a => {
            statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
            if (a.status !== 'success' && a.reason) reasonCounts[a.reason] = (reasonCounts[a.reason] || 0) + 1;
            const src = a.source || 'unknown';
            sourceCounts[src] = (sourceCounts[src] || 0) + 1;

            const user = userMap[a.user_id];
            const dept = user && user.department ? user.department : '未知部门';
            const role = user && user.role ? user.role : '未知角色';
            deptCounts[dept] = (deptCounts[dept] || 0) + 1;
            roleCounts[role] = (roleCounts[role] || 0) + 1;

            const name = user && user.real_name ? user.real_name : a.username;
            userLoginCounts[name] = (userLoginCounts[name] || 0) + 1;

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

        // --- Agent & Chat Analysis ---
        const agentUsage = {};
        const agentTokens = {};
        const agentLatencySum = {};
        const agentLatencyCount = {};
        const deptAgentUsage = {};
        const userAgentUsage = {};
        const rawChats = [];

        chatLogs.forEach(c => {
            const agent = agentMap[c.agent_id];
            const agentName = agent && agent.name ? agent.name : '未知Agent';
            const user = userMap[c.user_id];
            const dept = user && user.department ? user.department : '未知部门';
            const userName = user && user.real_name ? user.real_name : (user ? user.username : '未知用户');

            agentUsage[agentName] = (agentUsage[agentName] || 0) + 1;
            
            const tokens = parseInt(c.tokens_used) || 0;
            agentTokens[agentName] = (agentTokens[agentName] || 0) + tokens;

            const latency = parseFloat(c.latency) || 0;
            agentLatencySum[agentName] = (agentLatencySum[agentName] || 0) + latency;
            agentLatencyCount[agentName] = (agentLatencyCount[agentName] || 0) + 1;

            deptAgentUsage[dept] = (deptAgentUsage[dept] || 0) + 1;
            userAgentUsage[userName] = (userAgentUsage[userName] || 0) + 1;

            let dateStr = '未知日期';
            if (c.created_at) {
                const dateObj = new Date(c.created_at);
                if (!isNaN(dateObj)) {
                    dateStr = dateObj.toISOString().split('T')[0];
                }
            }

            rawChats.push({
                date: dateStr,
                agent: agentName,
                user: userName,
                dept: dept,
                tokens: tokens,
                latency: latency
            });
        });

        const agentLatencyAvg = {};
        for (let name in agentLatencySum) {
            agentLatencyAvg[name] = Number((agentLatencySum[name] / agentLatencyCount[name]).toFixed(2));
        }

        // --- Feedback Analysis ---
        const deptFeedback = {};
        const personFeedback = {};
        
        feedback.forEach(f => {
            // Trim whitespace and handle empty values
            const dept = (f['部门'] && f['部门'].toString().trim()) || '其他/未填';
            const person = (f['人员'] && f['人员'].toString().trim()) || '其他/未填';
            
            deptFeedback[dept] = (deptFeedback[dept] || 0) + 1;
            personFeedback[person] = (personFeedback[person] || 0) + 1;
        });

        const sortTop10 = (obj) => Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 10));
        const sortAll = (obj) => Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]));

        const result = {
            logins: {
                overview: {
                    usersTotal: users.length,
                    auditsTotal: loginAudits.length,
                    validAuditsTotal: validAudits.length,
                    uniqueUsersLoggedIn: new Set(validAudits.map(a => a.username)).size
                },
                status: statusCounts,
                failedReasons: reasonCounts,
                sources: sourceCounts,
                departments: sortTop10(deptCounts),
                roles: sortAll(roleCounts),
                topUsers: sortTop10(userLoginCounts),
                timeTrend: { dates: dateCounts, hours: hourCounts }
            },
            agents: {
                overview: {
                    totalChats: chatLogs.length,
                    totalTokens: Object.values(agentTokens).reduce((a,b)=>a+b, 0)
                },
                usage: sortAll(agentUsage),
                tokens: sortAll(agentTokens),
                latency: sortAll(agentLatencyAvg),
                departments: sortTop10(deptAgentUsage),
                users: sortTop10(userAgentUsage),
                rawChats: rawChats
            },
            feedback: {
                overview: {
                    totalFeedback: feedback.length
                },
                departments: sortAll(deptFeedback),
                persons: sortTop10(personFeedback),
                rawList: feedback.map(f => ({
                    id: f['序号'] || '',
                    dept: f['部门'] || '',
                    person: f['人员'] || '',
                    problem: f['问题'] || '',
                    path: f['资料路径'] || '',
                    date: f['反馈日期'] || '',
                    suggestion: f['建议'] || '',
                    remark: f['备注'] || ''
                }))
            }
        };

        fs.writeFileSync(path.join(baseDir, 'analysis_result_v2.json'), JSON.stringify(result, null, 2), 'utf8');
        console.log('Successfully generated analysis_result_v2.json from database.');
    } catch (e) {
        console.error('Error:', e);
    }
})();
