/**
 * 家族、婚姻、子嗣与传承系统统一导出入口。
 * 领域实现按职责拆分至 ./family/ 目录下的独立子模块。
 */
export * from './family/types';
export * from './family/tree';
export * from './family/marriage';
export * from './family/monthly';
export * from './family/succession';
