# 怎么把这个扩展发到 GitHub

包里已经有：`README.md`、`LICENSE`（MIT）、`.gitignore`，直接传就能用。

---

## 路线 A：网页上传（不用装任何东西）

**这条路最快，五分钟能完事。**

### 1. 建仓库

打开 https://github.com/new

```
Repository name   cortico-world-pukey
Description       Coopanion 的《酒鬼女神》World 扩展
Visibility        Public（要别人能装就选 Public）
Initialize       什么都别勾（不要 README、不要 .gitignore、不要 LICENSE）
```

点 **Create repository**。

### 2. 上传文件

新仓库页面会显示一段"quick setup"，找那行 **uploading an existing file**（或者直接打开）：

```
https://github.com/你的用户名/cortico-world-pukey/upload/main
```

**把整个文件夹拖进那个框里。**

⚠️ 注意：网页上传**会把子文件夹一起带上去**，但 `node_modules` 之类别拖。

要拖的内容：

```
src/           ← 必须
dist/          ← 必须（面板）
docs/          ← 必须（对战手册）
package.json
describe.json
README.md
LICENSE
.gitignore
```

### 3. 写提交信息

```
Commit changes
  Add: cortico-world-pukey v0.1.0
```

点 **Commit changes**。

### 4. 检查

打开 `https://github.com/你的用户名/cortico-world-pukey`，确认：

- README 渲染出来了（不是源码）
- `src/`、`dist/`、`docs/` 三个目录都在
- 点进 `docs/酒鬼女神-对战手册.md` 能看到中文

**目录结构在网页上看不到空文件夹，如果 `dist` 没上去，说明拖漏了。**

---

## 路线 B：装 Git 用命令行（以后要持续更新就选这个）

### 1. 装 Git

https://git-scm.com/download/win 下 Windows 版，一路下一步。

装完开个新的 PowerShell 窗口，验证：

```powershell
git --version
```

### 2. 配身份（只需一次）

```powershell
git config --global user.name "你的 GitHub 名字"
git config --global user.email "你的邮箱"
```

### 3. 本地建仓

```powershell
cd 'D:\dsh worker\cortico-world-pukey'

git init
git add .
git commit -m "Add: cortico-world-pukey v0.1.0"
```

### 4. 建空仓库

还是 https://github.com/new，名字 `cortico-world-pukey`，**什么都别初始化**。

建完它会给你一个地址，形如：

```
https://github.com/你的用户名/cortico-world-pukey.git
```

### 5. 推上去

```powershell
git branch -M main
git remote add origin https://github.com/你的用户名/cortico-world-pukey.git
git push -u origin main
```

第一次推会弹登录框。GitHub 现在不收密码，要 **Personal Access Token**：

```
GitHub → 右上头像 → Settings → Developer settings
      → Personal access tokens → Tokens (classic)
      → Generate new token (classic)
      → 勾 repo 这一项 → 生成
```

把那串 token 当密码粘进去。

### 6. 以后改完再推

```powershell
git add .
git commit -m "改了什么"
git push
```

---

## 发完之后

### 加个标签（可选，好看）

```powershell
git tag v0.1.0
git push origin v0.1.0
```

### 发到 npm（可选）

如果想让别人 `pnpm add cortico-world-pukey` 直接装：

```powershell
npm login
npm publish --access public
```

⚠️ 发布前把 `package.json` 里三处 `YOUR_NAME` 换成你的 GitHub 用户名：

```json
"repository": { "url": "git+https://github.com/YOUR_NAME/cortico-world-pukey.git" },
"homepage": "https://github.com/YOUR_NAME/cortico-world-pukey#readme",
"bugs": { "url": "https://github.com/YOUR_NAME/cortico-world-pukey/issues" }
```

### 别人怎么装

```powershell
# 从 GitHub 拉
git clone https://github.com/你的用户名/cortico-world-pukey.git
# 或者直接下载 zip 解压

# 放进 Coopanion 的扩展目录
Copy-Item -Recurse cortico-world-pukey "$env:ProgramData\Cortico\extensions\vendor\"

# 建软链
cd "$env:ProgramData\Cortico\extensions"
New-Item -ItemType Junction -Path "node_modules\cortico-world-pukey" `
         -Target "vendor\cortico-world-pukey"
```

再在 `extensions/package.json` 的依赖里加一行，重启 Coopanion 就有「酒鬼女神」这个 World 了。

---

## 常见问题

| 现象 | 原因 |
|---|---|
| 网页上传后目录不见了 | 拖的时候漏了；重新 upload 一次 |
| README 显示成源码 | 文件名不是 `README.md`（大小写要对） |
| 别人装了没反应 | 没在 World 页勾上；或者 `worlds.pukey.enabled` 还是 false |
| `git push` 报 403 | token 没勾 `repo` 权限，重新生成一个 |
| `git push` 报 `src refspec main does not match` | 先 `git branch -M main` 再推 |
