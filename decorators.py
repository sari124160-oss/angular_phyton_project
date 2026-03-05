from functools import wraps
from flask import request, jsonify
from models import User


def require_auth(f):
    """דקורטור שדורש אימות משתמש"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        user_id = None
        
        # ניסיון 1: מ-Authorization header
        auth_header = request.headers.get('Authorization')
        if auth_header:
            try:
                user_id = int(auth_header.replace('Bearer ', ''))
            except:
                pass
        
        # ניסיון 2: מ-JSON body
        if not user_id and request.is_json:
            data = request.get_json()
            user_id = data.get('user_id')
        
        # ניסיון 3: מ-form data
        if not user_id and request.form:
            user_id = request.form.get('user_id')
        
        # ניסיון 4: מ-query parameters
        if not user_id:
            user_id = request.args.get('user_id')
        
        if not user_id:
            print("❌ Auth failed: No user_id provided")
            return jsonify({'message': 'נדרש אימות - חסר user_id'}), 401
        
        try:
            user_id = int(user_id)
        except (ValueError, TypeError):
            print(f"❌ Auth failed: Invalid user_id format: {user_id}")
            return jsonify({'message': 'user_id לא תקין'}), 400
        
        user = User.query.get(user_id)
        if not user:
            print(f"❌ Auth failed: User {user_id} not found")
            return jsonify({'message': 'משתמש לא נמצא'}), 404
        
        if hasattr(user, 'is_blocked') and user.is_blocked:
            print(f"❌ Auth failed: User {user.username} is blocked")
            return jsonify({'message': 'משתמש חסום'}), 403
        
        print(f"✅ Auth success: {user.username} (ID: {user.id}, Role: {user.role})")
        
        return f(user, *args, **kwargs)
    
    return decorated_function


def require_admin(f):
    """דקורטור שדורש הרשאות מנהל"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        user_id = None
        
        # ניסיון 1: מ-Authorization header
        auth_header = request.headers.get('Authorization')
        if auth_header:
            try:
                user_id = int(auth_header.replace('Bearer ', ''))
            except:
                pass
        
        # ניסיון 2: מ-JSON body
        if not user_id and request.is_json:
            data = request.get_json()
            user_id = data.get('user_id')
        
        # ניסיון 3: מ-form data
        if not user_id and request.form:
            user_id = request.form.get('user_id')
        
        # ניסיון 4: מ-query parameters
        if not user_id:
            user_id = request.args.get('user_id')
        
        if not user_id:
            print("❌ Admin auth failed: No user_id")
            return jsonify({'message': 'נדרש אימות - חסר user_id'}), 401
        
        try:
            user_id = int(user_id)
        except (ValueError, TypeError):
            print(f"❌ Admin auth failed: Invalid user_id: {user_id}")
            return jsonify({'message': 'user_id לא תקין'}), 400
        
        user = User.query.get(user_id)
        if not user:
            print(f"❌ Admin auth failed: User {user_id} not found")
            return jsonify({'message': 'משתמש לא נמצא'}), 404
        
        if hasattr(user, 'is_blocked') and user.is_blocked:
            print(f"❌ Admin auth failed: User {user.username} is blocked")
            return jsonify({'message': 'משתמש חסום'}), 403
        
        if user.role != 'Admin':
            print(f"❌ Admin permission denied for {user.username} - Role: {user.role}")
            return jsonify({
                'message': 'נדרשות הרשאות מנהל',
                'user_role': user.role
            }), 403
        
        print(f"✅ Admin access granted: {user.username}")
        
        return f(user, *args, **kwargs)
    
    return decorated_function


def require_uploader(f):
    """דקורטור שדורש הרשאות מעלה תוכן"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        user_id = None
        
        # ניסיון 1: מ-Authorization header
        auth_header = request.headers.get('Authorization')
        if auth_header:
            try:
                user_id = int(auth_header.replace('Bearer ', ''))
            except:
                pass
        
        # ניסיון 2: מ-JSON body
        if not user_id and request.is_json:
            data = request.get_json()
            user_id = data.get('user_id')
        
        # ניסיון 3: מ-form data
        if not user_id and request.form:
            user_id = request.form.get('user_id')
        
        # ניסיון 4: מ-query parameters
        if not user_id:
            user_id = request.args.get('user_id')
        
        if not user_id:
            print("❌ Uploader auth failed: No user_id")
            return jsonify({'message': 'נדרש אימות - חסר user_id'}), 401
        
        try:
            user_id = int(user_id)
        except (ValueError, TypeError):
            print(f"❌ Uploader auth failed: Invalid user_id: {user_id}")
            return jsonify({'message': 'user_id לא תקין'}), 400
        
        user = User.query.get(user_id)
        if not user:
            print(f"❌ Uploader auth failed: User {user_id} not found")
            return jsonify({'message': 'משתמש לא נמצא'}), 404
        
        if hasattr(user, 'is_blocked') and user.is_blocked:
            print(f"❌ Uploader auth failed: User {user.username} is blocked")
            return jsonify({'message': 'משתמש חסום'}), 403
        
        # בדיקה אם המשתמש מורשה להעלות
        can_upload = (user.role == 'Admin') or (user.role == 'Uploader' and user.is_approved_uploader)
        
        if not can_upload:
            print(f"❌ Upload permission denied for {user.username} - Role: {user.role}, Approved: {user.is_approved_uploader}")
            return jsonify({
                'message': 'אין הרשאה להעלות מתכונים',
                'user_role': user.role,
                'is_approved': user.is_approved_uploader,
                'hint': 'שלח בקשה למנהל לקבלת הרשאת העלאה'
            }), 403
        
        print(f"✅ Uploader access granted: {user.username} (role={user.role})")
        
        return f(user, *args, **kwargs)
    
    return decorated_function