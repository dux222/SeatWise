package com.seatwise.api.error;
import org.springframework.dao.DataIntegrityViolationException; import org.springframework.http.*; import org.springframework.http.converter.HttpMessageNotReadableException; import org.springframework.web.bind.MethodArgumentNotValidException; import org.springframework.web.bind.annotation.*;
import java.time.Instant; import java.util.*;
@RestControllerAdvice
public class GlobalExceptionHandler {
 @ExceptionHandler(ApiException.class) public ResponseEntity<Map<String,Object>> handleApi(ApiException ex){return response(ex.getStatus(),ex.getMessage());}
 @ExceptionHandler(MethodArgumentNotValidException.class) public ResponseEntity<Map<String,Object>> handleValidation(MethodArgumentNotValidException ex){
  String message=ex.getBindingResult().getFieldErrors().stream().findFirst().map(e->e.getField()+" "+e.getDefaultMessage()).orElse("Validation failed");
  return response(HttpStatus.BAD_REQUEST,message);
 }
 @ExceptionHandler(HttpMessageNotReadableException.class) public ResponseEntity<Map<String,Object>> handleUnreadableBody(HttpMessageNotReadableException ex){return response(HttpStatus.BAD_REQUEST,"Request body is missing or malformed.");}
 @ExceptionHandler(DataIntegrityViolationException.class) public ResponseEntity<Map<String,Object>> handleConstraintConflict(DataIntegrityViolationException ex){return response(HttpStatus.CONFLICT,"This request conflicts with an existing record. Refresh and try again.");}
 @ExceptionHandler(Exception.class) public ResponseEntity<Map<String,Object>> handleUnexpected(Exception ex){
  return response(HttpStatus.INTERNAL_SERVER_ERROR,"An unexpected server error occurred. Check the backend logs for details.");
 }
 private ResponseEntity<Map<String,Object>> response(HttpStatus status,String message){Map<String,Object> body=new LinkedHashMap<>();body.put("timestamp",Instant.now());body.put("status",status.value());body.put("error",status.getReasonPhrase());body.put("message",message);return ResponseEntity.status(status).body(body);}
}
