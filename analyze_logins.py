import pandas as pd
import os
import psycopg2

# Database connection configuration
db_config = {
    'dbname': 'hxops_db',
    'user': 'postgres',
    'password': 'difyai123456',
    'host': '192.168.100.230',
    'port': '5432'
}

# Define file paths for local files (like Excel)
base_dir = r"c:\Users\PC\Desktop\HX工作目录\20260424\HXAgent员工使用情况分析\AIchatlogs"
feedback_path = os.path.join(base_dir, "AI问题收集.xlsx")

# Read the Database and Excel files
try:
    # Connect to the PostgreSQL database
    conn = psycopg2.connect(**db_config)
    
    # Read data from database tables into pandas DataFrames
    users_df = pd.read_sql_query("SELECT * FROM public.users", conn)
    login_audits_df = pd.read_sql_query("SELECT * FROM public.login_audits", conn)
    chat_logs_df = pd.read_sql_query("SELECT * FROM public.chat_logs", conn)
    agents_df = pd.read_sql_query("SELECT * FROM public.agents", conn)
    
    # Close the database connection
    conn.close()

    # Read the local Excel file
    feedback_df = pd.read_excel(feedback_path)
except Exception as e:
    print(f"Error reading data: {e}")
    exit()

print("============== 数据概览 ==============")
print(f"用户表记录数: {len(users_df)}")
print(f"登录审计表记录数: {len(login_audits_df)}")
print(f"对话日志记录数: {len(chat_logs_df)}")
print(f"Agent表记录数: {len(agents_df)}")
print(f"问题反馈记录数: {len(feedback_df)}")

# Filter out healthcheck or system accounts if needed (like 'healthcheck' username)
login_audits_df = login_audits_df[login_audits_df['username'] != 'healthcheck']
print(f"排除healthcheck后的实际登录记录数: {len(login_audits_df)}")
print()

# Convert created_at to datetime
login_audits_df['created_at'] = pd.to_datetime(login_audits_df['created_at'])
login_audits_df['date'] = login_audits_df['created_at'].dt.date
login_audits_df['hour'] = login_audits_df['created_at'].dt.hour

# Merge Data
# Merge login audits with users to get department, role, real_name
merged_df = pd.merge(login_audits_df, users_df, left_on='user_id', right_on='id', how='left', suffixes=('_audit', '_user'))

print("============== 1. 整体登录状态分析 ==============")
status_counts = login_audits_df['status'].value_counts()
for status, count in status_counts.items():
    print(f" - {status}: {count} 次 ({count/len(login_audits_df)*100:.2f}%)")

if 'failed' in status_counts or 'failure' in status_counts:
    print("\n[失败原因分析]")
    failed_logins = login_audits_df[login_audits_df['status'] != 'success']
    reason_counts = failed_logins['reason'].value_counts()
    for reason, count in reason_counts.items():
        print(f" - {reason}: {count} 次")

print("\n============== 2. 登录来源分析 ==============")
source_counts = login_audits_df['source'].value_counts()
for source, count in source_counts.items():
    print(f" - {source}: {count} 次")

print("\n============== 3. 部门与角色活跃度分析 ==============")
dept_counts = merged_df['department'].value_counts().head(10)
print("[各部门登录次数 Top 10]")
for dept, count in dept_counts.items():
    if pd.isna(dept) or dept == "":
        dept = "未知部门"
    print(f" - {dept}: {count} 次")

role_counts = merged_df['role'].value_counts()
print("\n[各角色登录次数]")
for role, count in role_counts.items():
    print(f" - {role}: {count} 次")

print("\n============== 4. 用户活跃度分析 ==============")
# Count total users who logged in
unique_users_login = login_audits_df['username'].nunique()
total_active_users = len(users_df[users_df['status'] == 'active'])
print(f"有登录记录的用户数: {unique_users_login} / 激活用户总数: {total_active_users}")

user_login_counts = merged_df['real_name'].fillna(merged_df['username_audit']).value_counts().head(10)
print("\n[最活跃用户 Top 10]")
for user, count in user_login_counts.items():
    print(f" - {user}: {count} 次")

print("\n============== 5. 登录时间趋势 ==============")
date_counts = login_audits_df['date'].value_counts().sort_index()
print(f"登录日期范围: {date_counts.index.min()} 至 {date_counts.index.max()}")
print("[每日登录次数统计]")
for date, count in date_counts.items():
    print(f" - {date}: {count} 次")

hour_counts = login_audits_df['hour'].value_counts().sort_index()
print("\n[登录高峰时段分布]")
for hour, count in hour_counts.items():
    print(f" - {hour:02d}点: {count} 次")

print("\n============== 6. Agent使用情况分析 ==============")
# Merge chat logs with agents and users
chat_merged_df = pd.merge(chat_logs_df, agents_df, left_on='agent_id', right_on='id', how='left', suffixes=('_chat', '_agent'))
chat_merged_df = pd.merge(chat_merged_df, users_df, left_on='user_id', right_on='id', how='left', suffixes=('', '_user'))

# Agent usage frequency
if 'name' in chat_merged_df.columns:
    agent_usage = chat_merged_df['name'].value_counts()
    print("[各Agent调用次数]")
    for agent, count in agent_usage.items():
        if pd.isna(agent):
            agent = "未知Agent"
        print(f" - {agent}: {count} 次")

# Tokens usage
if 'name' in chat_merged_df.columns and 'tokens' in chat_merged_df.columns:
    agent_tokens = chat_merged_df.groupby('name')['tokens'].sum().sort_values(ascending=False)
    print("\n[各Agent Token总耗量]")
    for agent, tokens in agent_tokens.items():
        print(f" - {agent}: {tokens} tokens")

# Average latency
if 'name' in chat_merged_df.columns and 'latency' in chat_merged_df.columns:
    agent_latency = chat_merged_df.groupby('name')['latency'].mean().sort_values()
    print("\n[各Agent平均响应时间(秒)]")
    for agent, latency in agent_latency.items():
        print(f" - {agent}: {latency:.2f} s")

# Department usage of agents
if 'department' in chat_merged_df.columns:
    dept_agent_usage = chat_merged_df['department'].value_counts().head(10)
    print("\n[各部门调用Agent次数 Top 10]")
    for dept, count in dept_agent_usage.items():
        if pd.isna(dept) or dept == "":
            dept = "未知部门"
        print(f" - {dept}: {count} 次")

# User usage of agents
if 'real_name' in chat_merged_df.columns and 'username' in chat_merged_df.columns:
    user_agent_usage = chat_merged_df['real_name'].fillna(chat_merged_df['username']).value_counts().head(10)
    print("\n[最活跃调用Agent用户 Top 10]")
    for user, count in user_agent_usage.items():
        print(f" - {user}: {count} 次")

print("\n============== 7. 用户问题反馈情况分析 ==============")
if not feedback_df.empty:
    feedback_df.columns = feedback_df.columns.str.strip()
    if '部门' in feedback_df.columns:
        dept_feedback = feedback_df['部门'].value_counts()
        print("[各部门反馈问题数量]")
        for dept, count in dept_feedback.items():
            if pd.isna(dept):
                dept = "未知部门"
            print(f" - {dept}: {count} 次")
    
    if '人员' in feedback_df.columns:
        person_feedback = feedback_df['人员'].value_counts().head(10)
        print("\n[反馈问题最多的人员 Top 10]")
        for person, count in person_feedback.items():
            if pd.isna(person):
                person = "未知人员"
            print(f" - {person}: {count} 次")
else:
    print("没有找到反馈数据。")

