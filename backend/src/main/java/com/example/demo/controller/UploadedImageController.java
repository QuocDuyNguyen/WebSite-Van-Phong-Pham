package com.example.demo.controller;

import com.example.demo.service.ImageStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.nio.file.Files;

@RestController
@RequestMapping("/uploads")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class UploadedImageController {
    private final ImageStorageService imageStorageService;

    @GetMapping("/{filename:.+}")
    public ResponseEntity<?> image(@PathVariable String filename) {
        try {
            var path = imageStorageService.resolve(filename);
            if (!Files.isRegularFile(path)) return ResponseEntity.notFound().build();
            MediaType type = filename.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
            return ResponseEntity.ok().contentType(type).body(new FileSystemResource(path));
        } catch (IllegalArgumentException exception) { return ResponseEntity.badRequest().build(); }
    }
}
