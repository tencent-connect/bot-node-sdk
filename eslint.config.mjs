import globals from 'globals';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';
import eslintPluginPrettier from 'eslint-plugin-prettier';
import jest from 'eslint-plugin-jest';

export default tseslint.config(
  // 全局忽略（替代 .eslintignore）
  {
    ignores: ['dist/**', 'node_modules/**', 'example/**', 'es/**', 'lib/**', 'typings/**'],
  },

  // JS/TS 基础推荐规则
  ...tseslint.configs.recommended,

  // Prettier 兼容（关闭冲突规则）
  eslintConfigPrettier,

  // 通用配置
  {
    languageOptions: {
      ecmaVersion: 2018,
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      prettier: eslintPluginPrettier,
    },
    rules: {
      'prettier/prettier': 'warn',

      // 从原 .eslintrc.js 迁移的规则
      '@typescript-eslint/no-var-requires': 'off',
      '@typescript-eslint/no-empty-interface': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/prefer-optional-chain': 'off',
      'no-new-func': 'off',
      complexity: 'off',
      'max-params': 'off',
      'no-param-reassign': 'off',
      'no-trailing-spaces': [
        'error',
        {
          skipBlankLines: true,
        },
      ],

      // 放宽一些对旧代码过于严格的规则
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  // 测试文件配置
  {
    files: ['test/**/*.ts'],
    plugins: {
      jest,
    },
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
    rules: {
      ...jest.configs.recommended.rules,
      'jest/no-conditional-expect': 'warn',
    },
  },
);
