"""Compile the source dossiers into the searchable public index. Requires Markdown."""
from pathlib import Path
import re,markdown
root=Path(__file__).resolve().parents[1]
lab=root/'studies/lab'
docs=root/'docs'
parts={}
for tag,category in [('tools','Tools'),('worlds','Worlds'),('craft','Craft')]:
    text=(docs/f'field-{tag}.md').read_text(encoding='utf8')
    text=re.sub(r'<a id="post-\d+"></a>', '', text)
    sections=re.split(r'(?m)^##?#? (\d\d) · (.+)$',text)
    for n,title,body in zip(sections[1::3],sections[2::3],sections[3::3]):
        parts[int(n)]=(category,title,body.split('\n## ')[0],f'field-{tag}')
parts[1]=('Craft','Restore detail from another frame',(docs/'temporal-repair.md').read_text(encoding='utf8').split('## Decision record')[1],'temporal-repair')
assert sorted(parts)==list(range(1,40))
rows=[]
for i,line in enumerate((docs/'field-sources.txt').read_text().splitlines(),1):
    author,post=line.split()
    cat,title,body,doc=parts[i]
    body=markdown.markdown(body,extensions=['fenced_code','tables'])
    body=body.replace('href="../','href="../../')
    url=f'https://x.com/{author}/status/{post}'
    rows.append(f'''<details id="post-{i:02}" data-kind="{cat}"><summary><small>{i:02}</small><b>{title}</b><span>{cat}</span></summary>
    <div><a href="{url}">@{author} ↗</a> · <a href="https://github.com/mcbradd/Bradd_VFX/blob/main/docs/{doc}.md">Run the experiment ↗</a>{body}</div></details>''')
assert len(rows)==39
(lab/'guide.html').write_text((lab/'guide.template').read_text(encoding='utf8').replace('<!-- studies -->','\n'.join(rows)),encoding='utf8')
