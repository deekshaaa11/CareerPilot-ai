package com.careerpilot.service;

import com.careerpilot.exception.GlobalExceptionHandler.ApiException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@Service
public class PdfExtractorService {

    public String extractText(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException("Please upload a non-empty PDF file.", HttpStatus.BAD_REQUEST, "PDF_EMPTY");
        }
        try {
            byte[] bytes = file.getBytes();
            if (bytes.length < 5 || !(bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F')) {
                throw new ApiException("Invalid file format. Only .pdf documents are supported.", HttpStatus.BAD_REQUEST, "INVALID_PDF");
            }
            try (PDDocument document = Loader.loadPDF(bytes)) {
                PDFTextStripper stripper = new PDFTextStripper();
                String text = stripper.getText(document);
                return text == null ? "" : text.trim();
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new ApiException("Failed to extract text from PDF: " + ex.getMessage(), HttpStatus.UNPROCESSABLE_ENTITY, "PDF_PARSE_ERROR");
        }
    }
}
