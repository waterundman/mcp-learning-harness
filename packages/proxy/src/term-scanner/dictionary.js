export const filesystemTerms = [
    {
        term: 'path',
        domain: 'filesystem',
        l1_concept: '文件或目录在文件系统中的位置标识。',
        l2_usage: '指定操作的目标位置，可以是绝对路径 (/home/user/file.txt) 或相对路径 (./file.txt)。',
        l3_parameters: '路径分隔符因 OS 而异 (Unix: /, Windows: \\)。特殊路径: . (当前目录), .. (上级目录), ~ (home 目录)。',
        l4_principle: '文件系统通过 inode (Unix) 或 MFT entry (NTFS) 管理文件元数据，路径是人可读的 inode 引用。',
    },
    {
        term: 'directory',
        domain: 'filesystem',
        l1_concept: '文件系统中用于组织文件的容器，可以包含文件和其他目录。',
        l2_usage: '创建目录用于组织项目结构，列出目录内容用于浏览文件。',
        l3_parameters: '权限模型: Unix rwx (读/写/执行), Windows ACL。空目录包含 . 和 .. 两个特殊条目。',
        l4_principle: '目录在文件系统中是特殊的文件，其内容是文件名到 inode 的映射表。',
    },
    {
        term: 'file',
        domain: 'filesystem',
        l1_concept: '文件系统中存储数据的基本单元，有名称、内容和元数据。',
        l2_usage: '读取文件获取内容，写入文件保存数据，创建文件初始化新内容。',
        l3_parameters: '元数据包括: 大小、权限、创建/修改/访问时间、所有者。文件描述符是进程级的文件引用。',
        l4_principle: '文件内容存储在磁盘块中，inode 记录块位置。大文件使用间接块或 extent 映射。',
    },
    {
        term: 'read',
        domain: 'filesystem',
        l1_concept: '从文件中获取数据的操作，不修改文件内容。',
        l2_usage: '读取操作是安全的，不会改变文件状态。适合浏览配置、查看日志、分析代码。',
        l3_parameters: '可指定读取范围 (offset, length)。编码影响读取结果 (UTF-8, ASCII, binary)。',
        l4_principle: 'read() 系统调用将文件描述符、缓冲区、字节数作为参数，内核从磁盘读取数据到用户空间缓冲区。',
    },
    {
        term: 'write',
        domain: 'filesystem',
        l1_concept: '向文件中写入数据的操作，会修改文件内容。',
        l2_usage: '写操作有风险，会覆盖原有内容。写入前应确认路径和内容正确。',
        l3_parameters: '模式: 覆盖 (w) vs 追加 (a)。权限: 需要文件写权限。原子性: 单次 write() 不保证原子性。',
        l4_principle: 'write() 系统调用将用户空间缓冲区数据写入内核缓冲区，由 pdflush 定期刷盘或 fsync 强制刷盘。',
    },
    {
        term: 'permission',
        domain: 'filesystem',
        l1_concept: '文件系统对用户/组/其他人的访问控制。',
        l2_usage: '权限不足会导致操作失败。常见错误: Permission denied。',
        l3_parameters: 'Unix: rwx (owner/group/other), chmod/chown 命令。Windows: ACL, icacls 命令。',
        l4_principle: '内核在每次文件操作时检查进程的 effective UID/GID 与文件权限的匹配关系。',
    },
    {
        term: 'stream',
        domain: 'filesystem',
        l1_concept: '程序与文件或其他 I/O 设备之间的数据通道。',
        l2_usage: '大文件读取使用流式处理避免内存溢出。Node.js 中 ReadStream/WritableStream。',
        l3_parameters: '缓冲区大小、highWaterMark 控制背压。pipe() 连接可读流和可写流。',
        l4_principle: '流基于 Unix 文件描述符和 POSIX read/write 语义。非阻塞 I/O 通过 epoll/kqueue 实现事件驱动。',
    },
    {
        term: 'encoding',
        domain: 'filesystem',
        l1_concept: '文件内容的字符编码格式。',
        l2_usage: '读取文本文件时需要指定正确的编码，否则会乱码。常见编码: UTF-8, ASCII, Latin-1。',
        l3_parameters: 'MCP filesystem server 默认 UTF-8。二进制文件应使用 base64 编码传输。',
        l4_principle: '文件本身不存储编码信息，编码是解释层面的概念。BOM (Byte Order Mark) 可标识 UTF-16/UTF-8。',
    },
];
export function lookupTerm(term) {
    const normalized = term.toLowerCase().replace(/[_\s-]+/g, '');
    return filesystemTerms.find((t) => t.term.toLowerCase().replace(/[_\s-]+/g, '') === normalized) ?? null;
}
export function searchTerms(query) {
    const normalized = query.toLowerCase();
    return filesystemTerms.filter((t) => t.term.toLowerCase().includes(normalized) ||
        t.l1_concept.toLowerCase().includes(normalized) ||
        t.domain.toLowerCase().includes(normalized));
}
//# sourceMappingURL=dictionary.js.map