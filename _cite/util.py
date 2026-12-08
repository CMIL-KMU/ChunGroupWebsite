"""
utility functions for cite process and plugins
"""

import subprocess
import json
import re
import yaml
from yaml.loader import SafeLoader
from pathlib import Path
from datetime import date, datetime
from rich import print
from diskcache import Cache
import os
import site

# Add python user base bin directory to PATH so user-installed CLI tools (like manubot) are found
user_bin = Path(site.getuserbase()) / "bin"
if user_bin.exists() and str(user_bin) not in os.environ.get("PATH", ""):
    os.environ["PATH"] = str(user_bin) + os.pathsep + os.environ.get("PATH", "")


# cache for time-consuming network requests
cache = Cache("./_cite/.cache")


# clear expired items from cache
cache.expire()


def log_cache(func):
    """
    decorator to use around memoized function to log if cached or or not
    """

    def wrap(*args):
        key = func.__cache_key__(*args)
        if key in cache:
            log(" (from cache)", level="INFO", newline=False)
        return func(*args)

    return wrap


def log(message="\n--------------------\n", indent=0, level="", newline=True):
    """
    log to terminal, color determined by indent and level
    """

    colors = {
        0: "[orange1]",
        1: "[salmon1]",
        2: "[violet]",
        3: "[sky_blue1]",
        "ERROR": "[#F43F5E]",
        "WARNING": "[#EAB308]",
        "SUCCESS": "[#10B981]",
        "INFO": "[grey70]",
    }
    prefixes = {
        "ERROR": "🚫 ERROR: ",
        "WARNING": "⚠️ WARNING: ",
    }
    color = get_safe(colors, level, "") or get_safe(colors, indent, "") or "[white]"
    prefix = get_safe(prefixes, level, "")
    if newline:
        print()
    print(indent * "    " + color + prefix + str(message) + "[/]", end="", flush=True)


def label(entry):
    """
    get "label" of dict entry (for logging purposes)
    """

    return str(list(entry.keys())[0]) + ": " + str(list(entry.values())[0])


def get_safe(item, path, default=None):
    """
    safely access value in nested lists/dicts
    """

    for part in str(path).split("."):
        try:
            part = int(part)
        except ValueError:
            part = part
        try:
            item = item[part]
        except (KeyError, IndexError, AttributeError, TypeError):
            return default
    return item


def index_of(_list, value, fallback=float("inf")):
    """
    index of, with fallback
    """

    try:
        return _list.index(value)
    except ValueError:
        return fallback


def list_of_dicts(data):
    """
    check if data is list of dicts
    """

    return isinstance(data, list) and all(isinstance(entry, dict) for entry in data)


def format_date(_date):
    """
    format date as YYYY-MM-DD, or no date if malformed
    """

    if isinstance(_date, int):
        return datetime.fromtimestamp(_date // 1000.0).strftime("%Y-%m-%d")
    if isinstance(_date, (date, datetime)):
        return _date.strftime("%Y-%m-%d")
    try:
        return datetime.strptime(_date, "%Y-%m-%d").strftime("%Y-%m-%d")
    except Exception:
        return ""


def load_data(path):
    """
    read data from yaml or json file
    """

    # convert to path object
    path = Path(path)

    # check if file exists
    if not path.is_file():
        raise Exception("Can't find file")

    # try to open file
    try:
        file = open(path, encoding="utf8")
    except Exception as e:
        raise Exception(e or "Can't open file")

    # try to parse as yaml
    try:
        with file:
            data = yaml.load(file, Loader=SafeLoader)
    except Exception:
        raise Exception("Can't parse file. Make sure it's valid YAML.")

    # if no errors, return data
    return data


def save_data(path, data):
    """
    write data to yaml file
    """

    # convert to path object
    path = Path(path)

    # try to open file
    try:
        file = open(path, mode="w")
    except Exception:
        raise Exception("Can't open file for writing")

    # prevent yaml anchors/aliases (pointers)
    yaml.Dumper.ignore_aliases = lambda *args: True

    # try to save data as yaml
    try:
        with file:
            yaml.dump(data, file, default_flow_style=False, sort_keys=False)
    except Exception:
        raise Exception("Can't save YAML to file")

    # write warning note to top of file
    note = "# DO NOT EDIT, GENERATED AUTOMATICALLY"
    try:
        with open(path, "r") as file:
            data = file.read()
        with open(path, "w") as file:
            file.write(f"{note}\n\n{data}")
    except Exception:
        raise Exception("Can't write to file")


def normalize_title(title):
    """
    normalize title for comparison (lowercase, alphanumeric only, collapse spaces)
    """
    if not title:
        return ""
    # remove HTML tags (e.g. <sub>, <i>)
    title = re.sub(r"<[^>]*>", "", title)
    # remove non-alphanumeric characters, convert to lowercase, and collapse whitespace
    title = re.sub(r"[^a-zA-Z0-9]", " ", title.lower())
    return " ".join(title.split())


def is_duplicate_title(t1, t2):
    """
    Check if two titles are duplicates, accounting for HTML tags and potential ellipsis truncation.
    """
    if not t1 or not t2:
        return False

    t1_clean = re.sub(r"<[^>]*>", "", t1).strip()
    t2_clean = re.sub(r"<[^>]*>", "", t2).strip()

    has_ellipsis1 = t1_clean.endswith("…") or t1_clean.endswith("...")
    has_ellipsis2 = t2_clean.endswith("…") or t2_clean.endswith("...")

    if has_ellipsis1:
        t1_clean = t1_clean.rstrip(".… ")
    if has_ellipsis2:
        t2_clean = t2_clean.rstrip(".… ")

    norm1 = normalize_title(t1_clean)
    norm2 = normalize_title(t2_clean)

    # Publisher HTML can insert line breaks around chemical subscripts.
    # Scholar removes that markup and joins the formula back together.
    if re.search(r"</?(?:sub|sup)\b", t1 + t2, re.IGNORECASE):
        norm1 = norm1.replace(" ", "")
        norm2 = norm2.replace(" ", "")

    if not norm1 or not norm2:
        return False

    if norm1 == norm2:
        return True

    if has_ellipsis1 and norm2.startswith(norm1):
        return True
    if has_ellipsis2 and norm1.startswith(norm2):
        return True

    return False


def has_scholar_metadata(source):
    """Scholar IDs are not resolvable by Manubot, including curated merges."""
    profile = source.get("gsid")
    return bool(
        profile
        and str(source.get("id", "")).startswith(f"{profile}:")
        and all(source.get(field) for field in ("title", "authors", "publisher", "link"))
    )


@log_cache
@cache.memoize(name="manubot", expire=90 * (60 * 60 * 24))
def cite_with_manubot(_id):
    """
    generate citation data for source id with Manubot
    """

    # run manubot
    try:
        commands = ["manubot", "cite", _id, "--log-level=WARNING"]
        output = subprocess.Popen(commands, stdout=subprocess.PIPE).communicate()
    except Exception as e:
        log(e, indent=3)
        raise Exception("Manubot could not generate citation")

    # parse results as json
    try:
        manubot = json.loads(output[0])[0]
    except Exception:
        raise Exception("Couldn't parse Manubot response")

    # new citation with only needed info
    citation = {}

    # original id
    citation["id"] = _id

    # title
    citation["title"] = get_safe(manubot, "title", "").strip()

    # authors
    citation["authors"] = []
    for author in get_safe(manubot, "author", {}):
        given = get_safe(author, "given", "").strip()
        family = get_safe(author, "family", "").strip()
        if given or family:
            citation["authors"].append(" ".join([given, family]))

    # publisher
    container = get_safe(manubot, "container-title", "").strip()
    collection = get_safe(manubot, "collection-title", "").strip()
    publisher = get_safe(manubot, "publisher", "").strip()
    pub_name = container or publisher or collection or ""

    volume = str(get_safe(manubot, "volume", "") or "").strip()
    issue = str(get_safe(manubot, "issue", "") or "").strip()
    page = str(get_safe(manubot, "page", "") or "").strip()

    details = []
    if volume:
        if issue:
            details.append(f"{volume} ({issue})")
        else:
            details.append(volume)
    if page:
        details.append(page)

    if pub_name:
        if details:
            citation["publisher"] = f"{pub_name} {', '.join(details)}"
        else:
            citation["publisher"] = pub_name
    else:
        citation["publisher"] = ""

    # extract date part
    def date_part(citation, index):
        try:
            return citation["issued"]["date-parts"][0][index]
        except (KeyError, IndexError, TypeError):
            return ""

    # date
    year = date_part(manubot, 0)
    if year:
        # fallbacks for month and day
        month = date_part(manubot, 1) or "1"
        day = date_part(manubot, 2) or "1"
        citation["date"] = format_date(f"{year}-{month}-{day}")
    else:
        # if no year, consider date missing data
        citation["date"] = ""

    # link
    citation["link"] = get_safe(manubot, "URL", "").strip()

    # return citation data
    return citation
