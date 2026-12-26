package com.nifty.screener;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@ComponentScan(basePackages = {"com.nifty.screener"})
@EntityScan(basePackages = {"com.nifty.screener.models"})
public class NiftyScreenerApplication {

    public static void main(String[] args) {
        SpringApplication.run(NiftyScreenerApplication.class, args);
    }
}