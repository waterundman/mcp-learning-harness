import { randomUUID } from 'node:crypto';
import type { QuizQuestion, QuestionType } from './types.js';

const QUESTION_TEMPLATES: Record<string, Array<{
  type: QuestionType;
  template: (key: string) => { question: string; options: string[]; correctIndex: number; explanation: string };
}>> = {
  read_file: [
    {
      type: 'one_step_prediction',
      template: (_key) => ({
        question: `当执行 read_file 操作时，如果文件不存在会发生什么？`,
        options: ['返回空内容', '抛出 FileNotFoundError', '自动创建文件', '返回 null'],
        correctIndex: 1,
        explanation: 'read_file 操作要求文件必须存在，否则会抛出文件未找到错误。',
      }),
    },
    {
      type: 'parameter_attribution',
      template: (_key) => ({
        question: `read_file 的 path 参数应该是什么格式？`,
        options: ['相对路径', '绝对路径', 'URL', '文件名即可'],
        correctIndex: 1,
        explanation: 'MCP filesystem server 通常要求绝对路径以确保安全性。',
      }),
    },
  ],
  write_file: [
    {
      type: 'error_diagnosis',
      template: (_key) => ({
        question: `write_file 操作报错 "Permission denied"，最可能的原因是什么？`,
        options: ['文件不存在', '磁盘空间不足', '没有写权限', '编码错误'],
        correctIndex: 2,
        explanation: 'Permission denied 错误表示当前用户对目标文件或目录没有写权限。',
      }),
    },
  ],
  path: [
    {
      type: 'one_step_prediction',
      template: (_key) => ({
        question: `Unix 系统中，路径 /home/user/../user/file.txt 等价于什么？`,
        options: ['/home/user/file.txt', '/home/file.txt', '/home/user/../file.txt', '路径无效'],
        correctIndex: 0,
        explanation: '.. 表示上级目录，/home/user/../user/ 回退到 /home/ 再进入 user/，结果不变。',
      }),
    },
  ],
  directory: [
    {
      type: 'parameter_attribution',
      template: (_key) => ({
        question: `创建嵌套目录时，需要确保什么条件？`,
        options: ['父目录必须存在', '使用递归创建选项', '有写权限', '以上都需要'],
        correctIndex: 3,
        explanation: '创建嵌套目录需要父目录存在（或递归创建）、有写权限、路径有效。',
      }),
    },
  ],
  permission: [
    {
      type: 'error_diagnosis',
      template: (_key) => ({
        question: `chmod 755 file.txt 设置了什么权限？`,
        options: ['所有人可读写', '所有者rwx，组和其他r-x', '只读', '所有人可执行'],
        correctIndex: 1,
        explanation: '755 = 所有者 rwx(7) + 组 r-x(5) + 其他 r-x(5)。',
      }),
    },
  ],
};

export class QuizGenerator {
  generate(conceptKey: string): QuizQuestion[] {
    const templates = QUESTION_TEMPLATES[conceptKey] ?? this.generateGeneric(conceptKey);
    return templates.map((t) => {
      const { question, options, correctIndex, explanation } = t.template(conceptKey);
      return {
        questionId: randomUUID(),
        conceptKey,
        questionType: t.type,
        question,
        options,
        correctIndex,
        explanation,
        difficulty: 'medium' as const,
      };
    });
  }

  private generateGeneric(_conceptKey: string) {
    return [
      {
        type: 'one_step_prediction' as QuestionType,
        template: (key: string) => ({
          question: `关于 "${key}"，以下哪项描述最准确？`,
          options: [`${key} 是一个操作`, `${key} 是一个概念`, `${key} 是一个参数`, `${key} 是一个风险`],
          correctIndex: 1,
          explanation: `"${key}" 是一个需要理解的核心概念。`,
        }),
      },
    ];
  }
}
