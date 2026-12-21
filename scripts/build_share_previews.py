#!/usr/bin/env python3
"""Build static share metadata and branded JPEGs from public, published CMS feeds."""
import hashlib
import html
import io
import json
import re
import time
from pathlib import Path
from collections import Counter
from urllib.parse import urlencode, urlparse, unquote, urljoin, quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://corceptivemedia.com"
ARTICLE_API = "https://script.google.com/macros/s/AKfycbyPtm1-TEtu-lGDF0cVdtGV5vmeoqQQ3UovxUKesXyxMraLj8G0v4R2N7LKoV0CUClTAQ/exec"
CAREER_API = "https://script.google.com/macros/s/AKfycbwN2yoH-MHqysBi1cJEYj_f1iKbkYgCDHmMvCkzgttRS0uDkLGopfIhR6oPuwZlhqDecQ/exec"
ASSESS_API = "https://script.google.com/macros/s/AKfycbx9I1EXVmh-jKDeZcEB9UfmF4Du9Uco9fNm_pis8PjN2od10hIPqgrRQSSm9XYANbVi/exec"
LOGO = ROOT / "Corceptive_Media_Logo.png"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
IMAGE_DIR = ROOT / "assets/share"
IMAGE_DIR.mkdir(parents=True, exist_ok=True)
ACTIVE_IMAGES = set()
def esc(x):
    return html.escape(str(x or ""), quote=True)
def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text(encoding="utf-8") != text:
        path.write_text(text, encoding="utf-8")
def fetch_public_feed(url, headers):
    # Only retry idempotent GETs on transient errors. Permanent HTTP errors surface immediately.
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers=headers), timeout=60) as response:
                return response.read(8_000_000).decode("utf-8").strip()
        except HTTPError as exc:
            if exc.code not in (408, 429) and not 500 <= exc.code < 600:
                raise
            if attempt == 2:
                raise
        except (URLError, TimeoutError, ConnectionError):
            if attempt == 2:
                raise
        delay = 2 ** (attempt + 1)
        print(f"::warning::Temporary CMS connection failure; retrying in {delay}s")
        time.sleep(delay)

def api(endpoint, **params):
    callback = "cmShareFeed"
    url = endpoint + "?" + urlencode({**params, "callback": callback})
    raw = fetch_public_feed(url, {"User-Agent":"CorceptiveSharePublisher/1.0"})
    if raw.startswith(callback + "("):
        raw = raw[len(callback)+1:].rstrip(";").rstrip()
        if not raw.endswith(")"): raise ValueError("Malformed JSONP")
        raw = raw[:-1]
    data = json.loads(raw)
    if data.get("ok") is not True or not isinstance(data.get("items"), list):
        raise ValueError("CMS did not return a valid public catalogue")
    return data
def local_cover(value):
    u = urlparse(urljoin(ORIGIN + "/", str(value or "")))
    if u.scheme != "https" or u.netloc != urlparse(ORIGIN).netloc:
        return None
    p = (ROOT / unquote(u.path).lstrip("/")).resolve()
    if p.is_relative_to(ROOT) and p.is_file():
        return p
    return None
def wrap(draw, title, font, width):
    lines, line = [], ""
    for word in title.split():
        trial = (line + " " + word).strip()
        if line and draw.textlength(trial, font=font) > width:
            lines.append(line); line = word
        else: line = trial
    if line: lines.append(line)
    return lines
def approved_career_image(category):
    # Fixed editorial artwork, outside the generated-image cleanup directory.
    if category not in ("careers", "internships", "projects", "early-career"):
        return None
    asset = ROOT / "assets" / "social" / (category + ".jpg")
    if not asset.is_file():
        return None
    with Image.open(asset) as image:
        if image.format != "JPEG" or image.size != (1200, 630):
            print(f"::warning::Invalid social artwork {asset}; retaining generated fallback")
            return None
    return ORIGIN + "/assets/social/" + asset.name

def picture(key, title, category, cover):
    source = local_cover(cover)
    logo_bytes = LOGO.read_bytes()
    source_bytes = source.read_bytes() if source else b""
    digest = hashlib.sha256(b"cm-share-v2" + title.encode() + category.encode() + logo_bytes + source_bytes).hexdigest()[:12]
    name = re.sub(r"[^A-Za-z0-9_-]", "-", key) + "-" + digest + ".jpg"
    target = IMAGE_DIR / name
    ACTIVE_IMAGES.add(name)
    if not target.exists():
        im = Image.new("RGB", (1200,630), "#f9eee0")
        d = ImageDraw.Draw(im)
        # Full-height article artwork on the right, editorial panel on the left.
        if source:
            art = ImageOps.fit(Image.open(io.BytesIO(source_bytes)).convert("RGB"), (570,630), method=Image.Resampling.LANCZOS)
            im.paste(art, (630,0))
        else:
            d.rectangle((630,0,1199,629),fill="#4a1e2b")
            d.ellipse((720,65,1230,575), outline="#b88652", width=3)
            d.ellipse((780,125,1170,515), outline="#dfb880", width=2)
            mark = Image.open(io.BytesIO(logo_bytes)).convert("RGBA")
            mark.thumbnail((270,270))
            im.paste(mark,(915-mark.width//2,315-mark.height//2),mark)
        d = ImageDraw.Draw(im)
        d.rectangle((627,0,632,629),fill="#c6a06c")
        logo = Image.open(io.BytesIO(logo_bytes)).convert("RGBA")
        logo.thumbnail((62,62))
        im.paste(logo,(44,38),logo)
        d.text((120,58),"CORCEPTIVE MEDIA",font=ImageFont.truetype(SANS,21),fill="#4a1e2b")
        d.text((48,133),category.upper()[:48],font=ImageFont.truetype(SANS,17),fill="#9b532d")
        d.line((48,166,175,166),fill="#ba9058",width=2)
        title = " ".join(title.split())
        for size in range(58,19,-2):
            font = ImageFont.truetype(SERIF,size)
            lines = wrap(d,title,font,535)
            step = int(size*1.22)
            if len(lines)*step <= 350 and all(d.textlength(x,font=font)<=535 for x in lines): break
        if len(lines)*step > 350 or any(d.textlength(x,font=font)>535 for x in lines):
            raise ValueError("Title does not fit the social card: "+title)
        y = 192
        for line in lines:
            d.text((48,y),line,font=font,fill="#4a1e2b")
            y += step
        d.text((48,575),"CORCEPTIVEMEDIA.COM",font=ImageFont.truetype(SANS,15),fill="#78604d")
        im.save(target,format="JPEG",quality=90,optimize=True,progressive=False)
    return ORIGIN + "/assets/share/" + name



def article_cover(key, cover):
    """Publish original artwork as a 1200x630 crawler-friendly JPEG without logo overlays."""
    value = str(cover or "").strip()
    source = local_cover(value) if value else None
    if source is None and value:
        u = urlparse(urljoin(ORIGIN + "/", value))
        if u.scheme == "https" and u.netloc and u.netloc != urlparse(ORIGIN).netloc:
            # External artwork is supplied by the CMS; do not invent its dimensions.
            return u.geturl(), {}
    if source is None:
        print(f"::warning::Missing article cover for {key}; using journal hero")
        source = local_cover("/mind-to-market/hero.webp")
    if source is None:
        return ORIGIN + "/Corceptive_Media_Logo.png", {}
    raw = source.read_bytes()
    digest = hashlib.sha256(b"cm-cover-only-v2-1200x630" + raw).hexdigest()[:12]
    name = key + "-cover-" + digest + ".jpg"
    target = IMAGE_DIR / name
    ACTIVE_IMAGES.add(name)
    if not target.exists():
        with Image.open(io.BytesIO(raw)) as original:
            art = ImageOps.exif_transpose(original).convert("RGB")
            art = ImageOps.fit(art, (1200, 630), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
            art.save(target, format="JPEG", quality=93, optimize=True)
    with Image.open(target) as art:
        width, height = art.size
    return ORIGIN + "/assets/share/" + name, {
        "og:image:secure_url":ORIGIN + "/assets/share/" + name,
        "og:image:width":str(width), "og:image:height":str(height), "og:image:type":"image/jpeg"
    }

def metadata(url,title,description,image,kind="website",extra=None,image_info=None):
    tags = [f'<link rel="canonical" href="{esc(url)}">']
    for k,v in {"og:type":kind,"og:site_name":"Corceptive Media","og:title":title,"og:description":description,"og:url":url,"og:image":image,**({"og:image:width":"1200","og:image:height":"630","og:image:type":"image/jpeg"} if image_info is None else image_info),"og:image:alt":title}.items():
        tags.append(f'<meta property="{k}" content="{esc(v)}">')
    for k,v in {"twitter:card":"summary_large_image","twitter:title":title,"twitter:description":description,"twitter:image":image,**(extra or {})}.items():
        tags.append(f'<meta name="{k}" content="{esc(v)}">')
    return "\n".join(tags)
def page(template,title,description,url,image,kind="website",extra=None,image_info=None):
    # Only generated, confirmed public article pages are indexable. The shared
    # query-string reader and non-article templates retain their original rules.
    if kind == "article" and extra and extra.get("cm-article-slug"):
        template = template.replace('<meta name="robots" content="noindex, follow">', '<meta name="robots" content="index, follow">', 1)
    template = re.sub(r'<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|cm-(?:article-slug|listing-id|listing-type|assessment-id))"[^>]*>\s*','',template,flags=re.I)
    template = re.sub(r'<link\s+rel="canonical"[^>]*>\s*','',template,flags=re.I)
    template = re.sub(r'<meta\s+name="description"[^>]*>\s*','',template,flags=re.I)
    template = re.sub(r'<title>.*?</title>',lambda _:f'<title>{esc(title)} | Corceptive Media</title>',template,count=1,flags=re.S|re.I)
    return template.replace("</head>",f'<meta name="description" content="{esc(description)}">\n'+metadata(url,title,description,image,kind,extra,image_info)+"\n</head>",1)
def token(value):
    value = str(value or "")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_&-]{0,159}",value): raise ValueError("Invalid public ID: "+value)
    return value
def clean_old(folder, old_ids, active_ids):
    for name in set(old_ids)-set(active_ids):
        name = token(name)
        path = folder / name / "index.html"
        if path.is_file(): path.unlink()
def old_manifest(path, default):
    return json.loads(path.read_text()) if path.exists() else default
def main():
    # All feeds must succeed before publication; never replace a catalogue with an API error.
    article_data = api(ARTICLE_API,action="list",_ts=str(int(__import__("time").time())))
    article_items = article_data["items"] + ([article_data["featured"]] if isinstance(article_data.get("featured"),dict) else [])
    article_items = {token(x["slug"]):x for x in article_items if x.get("slug") and x.get("title")}
    career_items = {k:api(CAREER_API,action="list",type=k)["items"] for k in ("internships","projects","early-career")}
    assessments = api(ASSESS_API)["items"]
    if not article_items: raise ValueError("Refusing to clear article catalogue on empty feed")
    folder = ROOT/"mind-to-market/article"
    template = (folder/"index.html").read_text(encoding="utf-8")
    manifest = folder/"share-index.json"
    for slug,item in sorted(article_items.items()):
        title = str(item["title"])
        desc = str(item.get("excerpt") or "")
        url = ORIGIN+"/mind-to-market/article/"+quote(slug,safe="")+"/"
        image, image_info = article_cover("article-"+slug,item.get("image_url"))
        write(folder/slug/"index.html",page(template,title,desc,url,image,"article",{"cm-article-slug":slug},image_info))
    # A stale or incomplete catalogue must not silently remove a live share URL.
    # Verify absent entries against the public article detail endpoint before pruning.
    prior_articles = old_manifest(manifest, [])
    for slug in sorted(set(prior_articles) - set(article_items)):
        try:
            callback = "cmShareFeed"
            url = ARTICLE_API + "?" + urlencode({"action":"article","slug":slug,"callback":callback,"_ts":str(int(__import__("time").time()))})
            raw = fetch_public_feed(url, {"User-Agent":"CorceptiveSharePublisher/1.0","Cache-Control":"no-cache"})
            if raw.startswith(callback + "("):
                raw = raw[len(callback)+1:].rstrip(";").rstrip()
                if not raw.endswith(")"): raise ValueError("Malformed JSONP")
                raw = raw[:-1]
            detail = json.loads(raw)
            item = detail.get("article")
            if detail.get("ok") is True and isinstance(item,dict) and item.get("slug") == slug and item.get("title"):
                article_items[slug] = item
                title = str(item["title"])
                desc = str(item.get("excerpt") or "")
                url = ORIGIN+"/mind-to-market/article/"+quote(slug,safe="")+"/"
                image, image_info = article_cover("article-"+slug,item.get("image_url"))
                write(folder/slug/"index.html",page(template,title,desc,url,image,"article",{"cm-article-slug":slug},image_info))
                print(f"::warning::Recovered {slug} from article detail; list feed omitted it")
            elif detail.get("ok") is not True:
                error = str(detail.get("error") or detail.get("message") or "").lower()
                if not any(x in error for x in ("not found", "not published", "unpublished")):
                    raise ValueError("Cannot confirm article removal: "+slug)
            elif item is not None:
                raise ValueError("Unexpected article detail: "+slug)
        except Exception as exc:
            raise RuntimeError("Refusing to prune article without reliable detail: "+slug) from exc
    clean_old(folder,prior_articles,article_items.keys())
    write(manifest,json.dumps(sorted(article_items),indent=2)+"\n")
    folder = ROOT/"careers/opportunity"
    template = (folder/"index.html").read_text(encoding="utf-8")
    manifest = folder/"share-index.json"
    prior = old_manifest(manifest,{})
    result = {}
    for kind,items in career_items.items():
        result[kind] = []
        counts = Counter(token(item.get("listing_id") or item.get("slug")) for item in items)
        for item in items:
            ident = token(item.get("listing_id") or item.get("slug"))
            if counts[ident] > 1:
                print(f"::warning::Duplicate {kind} listing ID {ident}; excluding its ambiguous share page")
                continue
            title = str(item.get("title") or "Opportunity")
            desc = str(item.get("short_description") or "")
            url = ORIGIN+"/careers/opportunity/"+kind+"/"+quote(ident,safe="")+"/"
            category = {"internships":"Internship opportunities","projects":"Learning & certifications","early-career":"Early-career opportunities"}[kind]
            image = approved_career_image(kind) or picture("career-"+kind+"-"+ident,title,category,"/careers/career-hero.webp")
            write(folder/kind/ident/"index.html",page(template,title,desc,url,image,extra={"cm-listing-id":ident,"cm-listing-type":kind}))
            result[kind].append(ident)
        clean_old(folder/kind,prior.get(kind,[]),result[kind])
        result[kind].sort()
    write(manifest,json.dumps(result,indent=2)+"\n")
    folder = ROOT/"assessment/detail"
    template = (folder/"index.html").read_text(encoding="utf-8")
    manifest = folder/"share-index.json"
    ids = []
    for item in assessments:
        ident = token(item["assessment_id"])
        title = str(item["title"])
        desc = str(item.get("short_description") or "")
        url = ORIGIN+"/assessment/detail/"+quote(ident,safe="")+"/"
        image = picture("assessment-"+ident,title,"Skill Assessments","/skill-assessment-hero.webp")
        write(folder/ident/"index.html",page(template,title,desc,url,image,extra={"cm-assessment-id":ident}))
        ids.append(ident)
    clean_old(folder,old_manifest(manifest,[]),ids)
    write(manifest,json.dumps(sorted(ids),indent=2)+"\n")
    for route,title,desc,cover in [
        ("careers/","Careers at Corceptive Media","Explore internships, practical projects and early-career opportunities.","/careers/career-hero.webp"),
        ("assessment/","Skill Assessments","Demonstrate practical skills through independent assessment and verifiable credentials.","/skill-assessment-hero.webp"),
        ("mind-to-market/","Mind to Market","Perspectives on consumer psychology, perception and markets.","/mind-to-market/hero.webp"),
        ("careers/internships/","Internship Opportunities","Explore hands-on guided internships with Corceptive Media.","/careers/career-hero.webp"),
        ("careers/projects/","Learning & Certifications","Explore guided industry projects and independent assessments.","/careers/career-hero.webp"),
        ("careers/early-career/","Early-Career Opportunities","Explore early-career opportunities with Corceptive Media.","/careers/career-hero.webp")]:
        path = ROOT/route/"index.html"
        category = {"careers/":"careers","careers/internships/":"internships","careers/projects/":"projects","careers/early-career/":"early-career"}.get(route)
        image = approved_career_image(category) or picture("page-"+route.strip("/").replace("/","-"),title,"Corceptive Media",cover)
        write(path,page(path.read_text(encoding="utf-8"),title,desc,ORIGIN+"/"+route,image))
    # Only generated images in this dedicated folder are managed here.
    for file in IMAGE_DIR.glob("*.jpg"):
        if file.name not in ACTIVE_IMAGES: file.unlink()
    print(f"Generated {len(article_items)} article, {sum(map(len,result.values()))} opportunity and {len(ids)} assessment previews.")
if __name__ == "__main__":
    main()
