package com.example.demo.controller;

import com.example.demo.service.ImageStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/products/images")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('admin', 'manager')")
public class ProductImageController {
    private final ImageStorageService imageStorageService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(@RequestParam("file") MultipartFile file) {
        try { return ResponseEntity.ok(Map.of("url", imageStorageService.store(file))); }
        catch (IllegalArgumentException exception) { return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage())); }
        catch (Exception exception) { return ResponseEntity.internalServerError().body(Map.of("error", "Image could not be stored.")); }
    }
}
