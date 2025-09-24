from flask import Flask, request, jsonify, send_from_directory, Response
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from openai import OpenAI
import os
import json
import time
import uuid
import chardet
from werkzeug.utils import secure_filename
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__, static_folder='frontend/build')
CORS(app)

# Configure database
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///study_assistant.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# Configure rate limiter
limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["100 per hour"]
)

# Configure OpenAI client
client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))

# Configure file upload
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'txt', 'pdf', 'doc', 'docx', 'md'}
MAX_FILE_SIZE = 16 * 1024 * 1024  # 16MB

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE

# Database Models
class UploadedFile(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    file_id = db.Column(db.String(36), unique=True, nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    detected_encoding = db.Column(db.String(50))
    upload_time = db.Column(db.DateTime, default=datetime.utcnow)
    total_chunks = db.Column(db.Integer, default=0)
    knowledge_points_count = db.Column(db.Integer, default=0)
    
    # Relationship
    knowledge_points = db.relationship('KnowledgePoint', backref='file', lazy=True, cascade='all, delete-orphan')

class KnowledgePoint(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    file_id = db.Column(db.String(36), db.ForeignKey('uploaded_file.file_id'), nullable=False)
    chunk_id = db.Column(db.String(100), nullable=False)
    chapter_title = db.Column(db.String(200))
    page_range_start = db.Column(db.Integer)
    page_range_end = db.Column(db.Integer)
    
    # Knowledge point content
    title = db.Column(db.String(200))
    definition = db.Column(db.Text)
    principle = db.Column(db.Text)
    examples = db.Column(db.Text)  # JSON string
    common_pitfalls = db.Column(db.Text)  # JSON string
    citations = db.Column(db.Text)  # JSON string
    tags = db.Column(db.Text)  # JSON string
    
    extraction_time = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'chunk_id': self.chunk_id,
            'chapter_title': self.chapter_title,
            'page_range': [self.page_range_start, self.page_range_end],
            'title': self.title,
            'definition': self.definition,
            'principle': self.principle,
            'examples': json.loads(self.examples) if self.examples else [],
            'common_pitfalls': json.loads(self.common_pitfalls) if self.common_pitfalls else [],
            'citations': json.loads(self.citations) if self.citations else [],
            'tags': json.loads(self.tags) if self.tags else [],
            'extraction_time': self.extraction_time.isoformat()
        }

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def detect_encoding(file_path):
    """Detect file encoding"""
    with open(file_path, 'rb') as f:
        raw_data = f.read()
        result = chardet.detect(raw_data)
        encoding = result['encoding']
        confidence = result['confidence']
        
        # If encoding confidence is low, try common Chinese encodings
        if confidence < 0.7:
            for fallback_encoding in ['utf-8', 'gbk', 'gb2312', 'gb18030', 'big5']:
                try:
                    raw_data.decode(fallback_encoding)
                    return fallback_encoding
                except UnicodeDecodeError:
                    continue
        
        return encoding if encoding else 'utf-8'

def read_file_with_encoding(file_path):
    """Read file with auto-detected encoding"""
    encoding = detect_encoding(file_path)
    
    try:
        with open(file_path, 'r', encoding=encoding) as f:
            return f.read(), encoding
    except UnicodeDecodeError:
        # If still fails, try with errors='ignore'
        try:
            with open(file_path, 'r', encoding=encoding, errors='ignore') as f:
                return f.read(), f"{encoding} (with ignored errors)"
        except Exception:
            # Last fallback: read with latin-1
            with open(file_path, 'r', encoding='latin-1') as f:
                content = f.read()
                return content, "latin-1 (fallback)"

# Initialize database
with app.app_context():
    db.create_all()

@app.route('/')
def serve():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/<path:path>')
def static_proxy(path):
    return send_from_directory(app.static_folder, path)

@app.route('/api/chat-stream', methods=['POST'])
@limiter.limit("20 per minute")
def chat_stream():
    try:
        data = request.get_json()
        message = data.get('message', '')
        model = data.get('model', 'gpt-4')
        conversation_history = data.get('conversation_history', [])
        
        if not message:
            return jsonify({'error': 'Message cannot be empty'}), 400
        
        # Build conversation messages including history
        messages = []
        
        # Add conversation history
        for msg in conversation_history:
            messages.append({
                "role": msg.get('role', 'user'),
                "content": msg.get('content', '')
            })
        
        # Add current user message
        messages.append({
            "role": "user",
            "content": message
        })
        
        # Configure parameters based on model
        api_params = {
            "model": model,
            "messages": messages,
            "stream": True
        }
        
        # Add parameters based on model capabilities
        if "gpt-5" not in model.lower():
            api_params["max_completion_tokens"] = 1000
            api_params["temperature"] = 0.7
        
        def generate():
            try:
                response = client.chat.completions.create(**api_params)
                
                for chunk in response:
                    if hasattr(chunk.choices[0], 'delta') and chunk.choices[0].delta.content:
                        content = chunk.choices[0].delta.content
                        
                        # Send each character individually for true word-by-word effect
                        for char in content:
                            char_data = json.dumps({'type': 'char', 'char': char})
                            yield f"data: {char_data}\n\n"
                        
                    if hasattr(chunk, 'usage') and chunk.usage:
                        usage_data = json.dumps({
                            'type': 'usage', 
                            'usage': {
                                'prompt_tokens': chunk.usage.prompt_tokens,
                                'completion_tokens': chunk.usage.completion_tokens,
                                'total_tokens': chunk.usage.total_tokens
                            }
                        })
                        yield f"data: {usage_data}\n\n"
                
                # Signal completion
                yield f"data: {json.dumps({'type': 'done'})}\n\n"
                
            except Exception as e:
                error_data = json.dumps({'type': 'error', 'error': str(e)})
                yield f"data: {error_data}\n\n"
        
        return Response(
            generate(), 
            mimetype='text/event-stream',
            headers={
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'X-Accel-Buffering': 'no'  # Disable nginx buffering
            }
        )
        
    except Exception as e:
        return jsonify({'error': f'API call failed: {str(e)}'}), 500

@app.route('/api/chat', methods=['POST'])
@limiter.limit("20 per minute") 
def chat_fallback():
    """Fallback non-streaming endpoint"""
    try:
        data = request.get_json()
        message = data.get('message', '')
        model = data.get('model', 'gpt-4')
        conversation_history = data.get('conversation_history', [])
        
        if not message:
            return jsonify({'error': 'Message cannot be empty'}), 400
        
        # Build messages
        messages = []
        for msg in conversation_history:
            messages.append({
                "role": msg.get('role', 'user'),
                "content": msg.get('content', '')
            })
        messages.append({"role": "user", "content": message})
        
        # Configure parameters
        api_params = {"model": model, "messages": messages}
        if "gpt-5" not in model.lower():
            api_params["max_completion_tokens"] = 1000
            api_params["temperature"] = 0.7
        
        response = client.chat.completions.create(**api_params)
        
        return jsonify({
            'response': response.choices[0].message.content,
            'usage': {
                'prompt_tokens': response.usage.prompt_tokens,
                'completion_tokens': response.usage.completion_tokens,
                'total_tokens': response.usage.total_tokens
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'API call failed: {str(e)}'}), 500



@app.route('/api/models', methods=['GET'])
def get_models():
    try:
        response = client.models.list()
        models = [model.id for model in response.data if 'gpt' in model.id]
        return jsonify({'models': models})
    except Exception as e:
        return jsonify({'error': f'Failed to get models list: {str(e)}'}), 500

@app.route('/api/upload-file', methods=['POST'])
@limiter.limit("10 per hour")
def upload_file():
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'File type not allowed'}), 400
        
        # Generate unique filename
        file_id = str(uuid.uuid4())
        filename = secure_filename(file.filename)
        file_extension = filename.rsplit('.', 1)[1].lower()
        unique_filename = f"{file_id}.{file_extension}"
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        
        file.save(file_path)
        
        # Read file content (for now, only handle text files)
        if file_extension in ['txt', 'md']:
            try:
                content, detected_encoding = read_file_with_encoding(file_path)
            except Exception as e:
                return jsonify({'error': f'Failed to read file: {str(e)}'}), 500
        else:
            # For other file types, we'll return a placeholder
            content = f"[FILE: {filename}] - Processing not yet implemented for this file type."
            detected_encoding = "N/A"
        
        # Save to database
        uploaded_file = UploadedFile(
            file_id=file_id,
            filename=filename,
            file_path=file_path,
            file_size=len(content),
            detected_encoding=detected_encoding
        )
        
        try:
            db.session.add(uploaded_file)
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': f'Failed to save file info: {str(e)}'}), 500
        
        return jsonify({
            'file_id': file_id,
            'filename': filename,
            'file_path': file_path,
            'content_preview': content[:500] + '...' if len(content) > 500 else content,
            'file_size': len(content),
            'detected_encoding': detected_encoding,
            'message': 'File uploaded successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to upload file: {str(e)}'}), 500

def chunk_text(text, chunk_size=2000, overlap=200):
    """Split text into chunks while maintaining sentence integrity"""
    sentences = text.split('。')
    chunks = []
    current_chunk = ""
    current_size = 0
    
    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue
            
        sentence_size = len(sentence) + 1  # +1 for the period
        
        if current_size + sentence_size > chunk_size and current_chunk:
            chunks.append(current_chunk.strip())
            # Start new chunk with overlap
            overlap_text = current_chunk[-overlap:] if len(current_chunk) > overlap else current_chunk
            current_chunk = overlap_text + sentence + "。"
            current_size = len(current_chunk)
        else:
            current_chunk += sentence + "。"
            current_size += sentence_size
    
    if current_chunk.strip():
        chunks.append(current_chunk.strip())
    
    return chunks

@app.route('/api/process-file', methods=['POST'])
@limiter.limit("5 per hour")
def process_file():
    try:
        data = request.get_json()
        file_id = data.get('file_id')
        
        if not file_id:
            return jsonify({'error': 'File ID is required'}), 400
        
        # Find the file in database
        uploaded_file = UploadedFile.query.filter_by(file_id=file_id).first()
        if not uploaded_file:
            return jsonify({'error': 'File not found in database'}), 404
        
        file_path = uploaded_file.file_path
        if not os.path.exists(file_path):
            return jsonify({'error': 'File not found on disk'}), 404
        
        # Read file content with encoding detection
        try:
            content, detected_encoding = read_file_with_encoding(file_path)
        except Exception as e:
            return jsonify({'error': f'Failed to read file: {str(e)}'}), 500
        
        # Split into chunks
        chunks = chunk_text(content)
        
        # Create chunk metadata
        chunk_data = []
        for i, chunk in enumerate(chunks):
            chunk_info = {
                'chunk_id': f"{file_id}_chunk_{i}",
                'chunk_index': i,
                'content': chunk,
                'word_count': len(chunk),
                'file_id': file_id
            }
            chunk_data.append(chunk_info)
        
        # Update file record with chunk count
        try:
            uploaded_file.total_chunks = len(chunks)
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            print(f"Failed to update chunk count: {e}")
        
        return jsonify({
            'file_id': file_id,
            'total_chunks': len(chunks),
            'chunks': chunk_data,
            'detected_encoding': detected_encoding,
            'message': 'File processed successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to process file: {str(e)}'}), 500

@app.route('/api/extract-knowledge', methods=['POST'])
@limiter.limit("20 per hour")
def extract_knowledge():
    try:
        data = request.get_json()
        chunk_content = data.get('chunk_content')
        chunk_id = data.get('chunk_id', 'unknown')
        chapter_title = data.get('chapter_title', 'Unknown Chapter')
        page_range = data.get('page_range', [1, 1])
        
        if not chunk_content:
            return jsonify({'error': 'Chunk content is required'}), 400
        
        # Build knowledge extraction prompt
        extraction_prompt = f"""
Task: Extract "knowledge points" from the current text chunk and provide detailed explanations with usable citations for each knowledge point.
Rules:
- Strictly output JSON according to OUTPUT_SCHEMA, no extra fields or natural language.
- Only use evidence from this chunk; if information is insufficient, leave knowledge_points as empty array.
- Citations must include chapter title, page range, or paragraph number (if provided).
- Output in the original language of the text; keep technical terms in original form; use inline `$$...$$` for formulas.

OUTPUT_SCHEMA:
{{
  "chunk_id": "<string>",
  "chapter_title": "<string>",
  "page_range": [<int>, <int>],
  "knowledge_points": [
    {{
      "title": "<no more than 20 characters>",
      "definition": "<accurate definition, ≤80 characters>",
      "principle": "<core principle/formula, multiline allowed>",
      "examples": ["<example 1, ≤40 characters>", "<example 2, ≤40 characters>"],
      "common_pitfalls": ["<pitfall 1>", "<pitfall 2>"],
      "citations": [
        {{"source":"<filename or chapter name>","pages":[<int>,<int>],"evidence_snippet":"<original text excerpt, ≤40 characters>"}}
      ],
      "tags": ["<subject>","<topic>"]
    }}
  ]
}}

When text chunk is mostly images/formulas and cannot be parsed, return:
{{"chunk_id":"<id>","chapter_title":"<title>","page_range":[a,b],"knowledge_points":[]}}

Text chunk content:
{chunk_content}

Please extract knowledge points:
"""
        
        # Call OpenAI API
        response = client.chat.completions.create(
            model="gpt-4",
            messages=[
                {"role": "system", "content": "You are a professional knowledge point extraction assistant, skilled at extracting structured knowledge point information from academic texts."},
                {"role": "user", "content": extraction_prompt}
            ],
            max_tokens=2000,
            temperature=0.1
        )
        
        # Parse returned JSON
        try:
            knowledge_data = json.loads(response.choices[0].message.content)
            # Ensure required fields are included
            knowledge_data['chunk_id'] = chunk_id
            knowledge_data['chapter_title'] = chapter_title
            knowledge_data['page_range'] = page_range
        except json.JSONDecodeError:
            # If JSON parsing fails, return empty knowledge points array
            knowledge_data = {
                "chunk_id": chunk_id,
                "chapter_title": chapter_title,
                "page_range": page_range,
                "knowledge_points": []
            }
        
        # Save knowledge points to database
        file_id = chunk_id.split('_chunk_')[0] if '_chunk_' in chunk_id else 'unknown'
        uploaded_file = UploadedFile.query.filter_by(file_id=file_id).first()
        
        saved_knowledge_points = []
        if knowledge_data['knowledge_points']:
            for kp in knowledge_data['knowledge_points']:
                try:
                    knowledge_point = KnowledgePoint(
                        file_id=file_id,
                        chunk_id=chunk_id,
                        chapter_title=chapter_title,
                        page_range_start=page_range[0],
                        page_range_end=page_range[1],
                        title=kp.get('title', ''),
                        definition=kp.get('definition', ''),
                        principle=kp.get('principle', ''),
                        examples=json.dumps(kp.get('examples', []), ensure_ascii=False),
                        common_pitfalls=json.dumps(kp.get('common_pitfalls', []), ensure_ascii=False),
                        citations=json.dumps(kp.get('citations', []), ensure_ascii=False),
                        tags=json.dumps(kp.get('tags', []), ensure_ascii=False)
                    )
                    db.session.add(knowledge_point)
                    saved_knowledge_points.append(knowledge_point)
                except Exception as e:
                    print(f"Failed to save knowledge point: {e}")
                    continue
            
            # Update file's knowledge points count
            if uploaded_file:
                try:
                    uploaded_file.knowledge_points_count = len(uploaded_file.knowledge_points) + len(saved_knowledge_points)
                    db.session.commit()
                except Exception as e:
                    db.session.rollback()
                    print(f"Failed to update knowledge points count: {e}")
        
        return jsonify({
            'success': True,
            'data': knowledge_data,
            'saved_count': len(saved_knowledge_points),
            'usage': {
                'prompt_tokens': response.usage.prompt_tokens,
                'completion_tokens': response.usage.completion_tokens,
                'total_tokens': response.usage.total_tokens
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to extract knowledge: {str(e)}'}), 500

@app.route('/api/files', methods=['GET'])
def get_files():
    """Get list of all uploaded files"""
    try:
        files = UploadedFile.query.order_by(UploadedFile.upload_time.desc()).all()
        files_data = []
        
        for file in files:
            files_data.append({
                'id': file.id,
                'file_id': file.file_id,
                'filename': file.filename,
                'file_size': file.file_size,
                'detected_encoding': file.detected_encoding,
                'upload_time': file.upload_time.isoformat(),
                'total_chunks': file.total_chunks,
                'knowledge_points_count': file.knowledge_points_count
            })
        
        return jsonify({
            'success': True,
            'files': files_data,
            'total_count': len(files_data)
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to get files: {str(e)}'}), 500

@app.route('/api/files/<file_id>/knowledge-points', methods=['GET'])
def get_file_knowledge_points(file_id):
    """Get all knowledge points for a specific file"""
    try:
        uploaded_file = UploadedFile.query.filter_by(file_id=file_id).first()
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        knowledge_points = KnowledgePoint.query.filter_by(file_id=file_id).order_by(KnowledgePoint.extraction_time.desc()).all()
        
        knowledge_points_data = [kp.to_dict() for kp in knowledge_points]
        
        return jsonify({
            'success': True,
            'file_info': {
                'file_id': uploaded_file.file_id,
                'filename': uploaded_file.filename,
                'upload_time': uploaded_file.upload_time.isoformat(),
                'total_chunks': uploaded_file.total_chunks,
                'knowledge_points_count': uploaded_file.knowledge_points_count
            },
            'knowledge_points': knowledge_points_data,
            'total_count': len(knowledge_points_data)
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to get knowledge points: {str(e)}'}), 500

@app.route('/api/knowledge-points', methods=['GET'])
def get_all_knowledge_points():
    """Get all knowledge points"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        
        knowledge_points = KnowledgePoint.query.order_by(KnowledgePoint.extraction_time.desc()).paginate(
            page=page, per_page=per_page, error_out=False
        )
        
        knowledge_points_data = [kp.to_dict() for kp in knowledge_points.items]
        
        return jsonify({
            'success': True,
            'knowledge_points': knowledge_points_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total': knowledge_points.total,
                'pages': knowledge_points.pages,
                'has_next': knowledge_points.has_next,
                'has_prev': knowledge_points.has_prev
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to get knowledge points: {str(e)}'}), 500

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get statistics data"""
    try:
        total_files = UploadedFile.query.count()
        total_knowledge_points = KnowledgePoint.query.count()
        
        # Activity in the last 7 days
        from datetime import datetime, timedelta
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        recent_files = UploadedFile.query.filter(UploadedFile.upload_time >= seven_days_ago).count()
        recent_knowledge_points = KnowledgePoint.query.filter(KnowledgePoint.extraction_time >= seven_days_ago).count()
        
        return jsonify({
            'success': True,
            'stats': {
                'total_files': total_files,
                'total_knowledge_points': total_knowledge_points,
                'recent_files': recent_files,
                'recent_knowledge_points': recent_knowledge_points,
                'avg_knowledge_points_per_file': round(total_knowledge_points / total_files, 1) if total_files > 0 else 0
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to get stats: {str(e)}'}), 500

@app.route('/api/test-stream', methods=['GET'])
def test_stream():
    """Test endpoint to verify character-by-character streaming works"""
    def generate():
        import time
        test_message = "This is a test of character-by-character streaming. You should see each letter appear one by one!"
        
        for char in test_message:
            data = json.dumps({'type': 'char', 'char': char})
            yield f"data: {data}\n\n"
            time.sleep(0.05)  # 50ms delay per character
        
        # Send completion
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
    
    return Response(
        generate(), 
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
            'X-Accel-Buffering': 'no'
        }
    )

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
