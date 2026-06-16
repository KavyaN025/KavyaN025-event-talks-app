import time
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
import requests
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
cache = {
    "data": None,
    "last_updated": 0
}
CACHE_DURATION = 900  # 15 minutes

def parse_release_feed(xml_content):
    root = ET.fromstring(xml_content)
    namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', namespaces):
        title = entry.find('atom:title', namespaces).text
        updated = entry.find('atom:updated', namespaces).text
        
        link_elem = entry.find("atom:link[@rel='alternate']", namespaces)
        link = link_elem.get('href') if link_elem is not None else ''
        
        content_elem = entry.find('atom:content', namespaces)
        content_html = content_elem.text if content_elem is not None else ''
        
        soup = BeautifulSoup(content_html, 'html.parser')
        
        updates = []
        current_type = None
        current_content_parts = []
        
        # Traverse children of the soup content to separate h3 headers and content
        for el in soup.children:
            if el.name == 'h3':
                if current_type is not None:
                    # Save the previous update
                    updates.append({
                        'type': current_type,
                        'content': "".join(str(x) for x in current_content_parts).strip()
                    })
                current_type = el.text.strip()
                current_content_parts = []
            elif el.name is not None:
                if current_type is not None:
                    current_content_parts.append(el)
            else:
                # NavigableString
                if current_type is not None and str(el).strip():
                    current_content_parts.append(el)
                    
        # Add the last update
        if current_type is not None:
            updates.append({
                'type': current_type,
                'content': "".join(str(x) for x in current_content_parts).strip()
            })
            
        # Fallback if no updates were extracted
        if not updates and content_html.strip():
            updates.append({
                'type': 'Update',
                'content': content_html.strip()
            })
            
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or not cache["data"] or (now - cache["last_updated"] > CACHE_DURATION):
        try:
            # Set headers to look like a standard web browser request
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
            response = requests.get(FEED_URL, headers=headers, timeout=15)
            response.raise_for_status()
            
            parsed_entries = parse_release_feed(response.content)
            cache["data"] = parsed_entries
            cache["last_updated"] = now
            return jsonify({
                "status": "success",
                "source": "network",
                "last_updated": cache["last_updated"],
                "data": parsed_entries
            })
        except Exception as e:
            # Fall back to cache if it's available, otherwise return error
            if cache["data"]:
                return jsonify({
                    "status": "partial_error",
                    "message": str(e),
                    "source": "cache_fallback",
                    "last_updated": cache["last_updated"],
                    "data": cache["data"]
                })
            return jsonify({
                "status": "error",
                "message": str(e)
            }), 500
    else:
        return jsonify({
            "status": "success",
            "source": "cache",
            "last_updated": cache["last_updated"],
            "data": cache["data"]
        })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
