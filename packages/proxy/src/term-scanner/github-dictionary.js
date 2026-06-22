export const githubTerms = [
    {
        term: 'repository',
        domain: 'github',
        l1_concept: '代码仓库，包含项目的所有文件、提交历史和分支。',
        l2_usage: '创建仓库初始化项目，克隆仓库获取代码，搜索仓库发现开源项目。',
        l3_parameters: '属性: name, description, private, default_branch, topics。',
        l4_principle: 'Git 仓库是分布式版本控制的核心，每个开发者拥有完整副本。GitHub 添加了协作层。',
    },
    {
        term: 'branch',
        domain: 'github',
        l1_concept: '代码的独立开发线，从某个提交点分叉出来。',
        l2_usage: '创建分支进行功能开发，不影响主分支。合并分支将变更集成回主分支。',
        l3_parameters: '属性: name, commit (HEAD)。默认分支通常是 main。',
        l4_principle: '分支是指向提交的可变指针。Git 使用快照而非差异存储。',
    },
    {
        term: 'commit',
        domain: 'github',
        l1_concept: '代码变更的快照，包含变更内容、作者、时间和消息。',
        l2_usage: '提交记录每次有意义的变更。好的提交消息帮助理解历史。',
        l3_parameters: '属性: sha, message, author, committer, parents, tree。',
        l4_principle: '提交是不可变的，通过 SHA-1 哈希标识。形成有向无环图 (DAG)。',
    },
    {
        term: 'pull_request',
        domain: 'github',
        l1_concept: '请求将一个分支的变更合并到另一个分支的提案。',
        l2_usage: 'PR 是代码审查的载体。创建 PR 后团队成员可以评论、审查、批准。',
        l3_parameters: '属性: title, body, head, base, state, reviewers, labels。',
        l4_principle: 'PR 基于 Git 的 merge 机制。支持 merge commit、squash、rebase 三种合并策略。',
    },
    {
        term: 'issue',
        domain: 'github',
        l1_concept: '用于跟踪任务、bug、功能请求的讨论单元。',
        l2_usage: '创建 issue 记录问题，分配责任人，关联 PR，关闭完成。',
        l3_parameters: '属性: title, body, state, labels, assignees, milestone。',
        l4_principle: 'Issue 是 GitHub 的项目管理基础。可通过关键词自动关联 PR (fixes #123)。',
    },
    {
        term: 'workflow',
        domain: 'github',
        l1_concept: 'GitHub Actions 的自动化流程定义。',
        l2_usage: '定义 CI/CD 流程：代码推送时自动测试、构建、部署。',
        l3_parameters: '属性: name, on (触发条件), jobs (步骤)。YAML 格式定义。',
        l4_principle: 'GitHub Actions 使用 YAML 定义工作流。支持 matrix 构建、缓存、artifacts。',
    },
    {
        term: 'merge',
        domain: 'github',
        l1_concept: '将一个分支的变更整合到另一个分支的操作。',
        l2_usage: '合并 PR 将功能分支的代码集成到主分支。',
        l3_parameters: '策略: merge commit (保留历史), squash (压缩为一个提交), rebase (线性历史)。',
        l4_principle: 'Git merge 使用三路合并算法。冲突时需要手动解决。',
    },
    {
        term: 'rebase',
        domain: 'github',
        l1_concept: '将一系列提交重新应用到新的基础提交上。',
        l2_usage: 'Rebase 保持线性历史。交互式 rebase 可以编辑、合并、重排提交。',
        l3_parameters: 'git rebase -i 打开交互式编辑器。',
        l4_principle: 'Rebase 重写提交历史。不要对已推送的公共分支 rebase。',
    },
    {
        term: 'clone',
        domain: 'github',
        l1_concept: '将远程仓库完整复制到本地。',
        l2_usage: '克隆仓库开始本地开发。包含所有分支和提交历史。',
        l3_parameters: 'git clone <url> [--depth 1] (--depth 用于浅克隆)。',
        l4_principle: '克隆创建完整的分布式副本。浅克隆只获取最近的提交。',
    },
    {
        term: 'fork',
        domain: 'github',
        l1_concept: '在自己的账户下创建他人仓库的副本。',
        l2_usage: 'Fork 开源项目后在副本上开发，然后通过 PR 贡献回原项目。',
        l3_parameters: 'GitHub fork 保留原仓库的 URL 引用 (upstream)。',
        l4_principle: 'Fork 是 GitHub 的协作模型核心。支持 "fork and pull" 工作流。',
    },
    {
        term: 'tag',
        domain: 'github',
        l1_concept: '对特定提交的命名标记，通常用于版本发布。',
        l2_usage: '创建 tag 标记发布版本 (v1.0.0)。轻量 tag 和注释 tag。',
        l3_parameters: 'git tag v1.0.0 -m "Release 1.0"',
        l4_principle: 'Tag 是不可变的指针。注释 tag 包含额外的元数据。',
    },
    {
        term: 'release',
        domain: 'github',
        l1_concept: '基于 tag 的正式版本发布，包含发布说明和资产文件。',
        l2_usage: '创建 release 发布新版本。附带 changelog 和二进制文件。',
        l3_parameters: '属性: tag_name, name, body, draft, prerelease。',
        l4_principle: 'Release 是 GitHub 的分发机制。支持预发布和草稿。',
    },
    {
        term: 'review',
        domain: 'github',
        l1_concept: '对 Pull Request 的代码审查。',
        l2_usage: '审查者可以评论、批准或请求变更。多轮审查直到代码质量达标。',
        l3_parameters: '状态: approved, changes_requested, commented。',
        l4_principle: 'Code review 是质量保证的核心环节。GitHub 支持 required reviews。',
    },
    {
        term: 'label',
        domain: 'github',
        l1_concept: '用于分类和组织 issue/PR 的标签。',
        l2_usage: '添加标签分类任务类型 (bug, enhancement)、优先级、状态。',
        l3_parameters: '属性: name, color, description。',
        l4_principle: '标签是 GitHub 项目管理的元数据。支持过滤和搜索。',
    },
    {
        term: 'milestone',
        domain: 'github',
        l1_concept: '将 issue/PR 组织到特定目标或版本的容器。',
        l2_usage: '创建里程碑跟踪版本进度。关联的 issue 显示完成百分比。',
        l3_parameters: '属性: title, description, due_on, state。',
        l4_principle: '里程碑帮助团队跟踪迭代进度。',
    },
];
export function lookupGitHubTerm(term) {
    const normalized = term.toLowerCase().replace(/[_\s-]+/g, '');
    return githubTerms.find((t) => t.term.toLowerCase().replace(/[_\s-]+/g, '') === normalized) ?? null;
}
export function searchGitHubTerms(query) {
    const normalized = query.toLowerCase();
    return githubTerms.filter((t) => t.term.toLowerCase().includes(normalized) ||
        t.l1_concept.toLowerCase().includes(normalized));
}
//# sourceMappingURL=github-dictionary.js.map