---
title: "Jekyll 花括号百分号转义输出"
date: 2014-04-25
categories: ["Jekyll"]
tags: ["Jekyll"]
slug: "Jekyll-Escape-Character"
legacyPath: "/jekyll/2014/04/25/Jekyll-Escape-Character"
---

Markdown 下`{% 内容 %}`、`{{ 内容 }}`都可以正常输出的，但是 Jekyll 下编译会失败，生成不了页面，`jekyll serve`也会启动失败

##### 解决方法：
需要转义的地方使用


	{ % raw % }需要原样输出的内容{ % endraw % }

注意：以上代码中花括号需要跟百分号紧贴在一起，否则不生效，这里不贴在一起是因为`{ % raw % }`对自身不起作用╮(￣▽￣")╭
	
这样就可以原样输出了。
