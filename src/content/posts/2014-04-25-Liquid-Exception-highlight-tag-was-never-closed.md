---
title: "Jekyll 提示 Liquid Exception：highlight tag was never closed 的解决办法"
date: 2014-04-25
categories: ["Jekyll"]
tags: ["Jekyll","Pygments","Highlight"]
slug: "Liquid-Exception-highlight-tag-was-never-closed"
legacyPath: "/jekyll/2014/04/25/Liquid-Exception-highlight-tag-was-never-closed"
---

在使用 Pygments 的时候，在
`{% highlight shortname %}`
跟`{% endhighlight %}`之间插入了代码之后，

在终端输入`jekyll serve`之后，提示

	Liquid Exception: highlight tag was never closed
	
这是 Jekyll 的一个 Bug ，在 Bug 解决之前，可以在 `_config.yml` 内加上语句：

	excerpt_separator: ""
	
然后就可以顺利使用Jekyll生成页面了。
