package com.example.demo.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ImageStorageService {
    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png");
    private final Path storageDirectory;

    public ImageStorageService(@Value("${app.upload-dir:uploads}") String uploadDirectory) {
        this.storageDirectory = Path.of(uploadDirectory).toAbsolutePath().normalize();
    }

    public String store(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES) throw new IllegalArgumentException("Choose an image up to 5 MB.");
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED_TYPES.contains(type)) throw new IllegalArgumentException("Only JPEG and PNG images are supported.");
        byte[] content = file.getBytes();
        BufferedImage image = ImageIO.read(new java.io.ByteArrayInputStream(content));
        if (image == null || image.getWidth() < 1 || image.getHeight() < 1 || image.getWidth() > 8000 || image.getHeight() > 8000)
            throw new IllegalArgumentException("The uploaded file is not a valid image.");
        String extension = "image/png".equals(type) ? ".png" : ".jpg";
        Files.createDirectories(storageDirectory);
        String filename = UUID.randomUUID() + extension;
        Path destination = storageDirectory.resolve(filename).normalize();
        if (!destination.getParent().equals(storageDirectory)) throw new IllegalArgumentException("Invalid file name.");
        Files.write(destination, content);
        return "/uploads/" + filename;
    }

    public Path resolve(String filename) {
        if (filename == null || !filename.matches("[a-f0-9-]{36}\\.(png|jpg)")) throw new IllegalArgumentException("Invalid image name.");
        Path resolved = storageDirectory.resolve(filename).normalize();
        if (!resolved.getParent().equals(storageDirectory)) throw new IllegalArgumentException("Invalid image name.");
        return resolved;
    }
}
