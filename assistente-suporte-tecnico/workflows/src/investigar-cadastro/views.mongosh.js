// GERADO por views.js (node views.js --mongosh > views.mongosh.js). Não edite à mão.
// Cria/atualiza as views de leitura do investigar_cadastro, os índices delas e um papel só-leitura das views.
// Rodar com um usuário com permissão de createIndex, createCollection/collMod e createRole no banco practium:
//   mongosh "<string de conexão>" --file views.mongosh.js
// Idempotente: recria cada view com a definição atual; createIndex não duplica índice.
// Para criar o usuário do agente (só lê as views), rode depois, no mesmo mongosh:
//   db.getSiblingDB('practium').createUser({ user: 'flora_views', pwd: passwordPrompt(), roles: ['investigadorViews'] })

const d = db.getSiblingDB('practium');
const views = {
 "v_logs": [
  "logs",
  [
   {
    "$project": {
     "_id": 0,
     "author": 1,
     "createdAt": 1,
     "logType": 1,
     "status": 1,
     "httpStatus": 1,
     "_r": {
      "$regexFind": {
       "input": "$log",
       "regex": "(GET|POST|PUT|PATCH|DELETE) ([^ ?]+?)(?=[?:]|\\s|$)"
      }
     },
     "_h": {
      "$regexFind": {
       "input": "$log",
       "regex": " em (?:GET|POST|PUT|PATCH|DELETE) \\S+: ([\\s\\S]*)$"
      }
     },
     "_a": {
      "$regexFind": {
       "input": "$log",
       "regex": "> ([\\s\\S]*)$"
      }
     },
     "log": 1
    }
   },
   {
    "$set": {
     "method": {
      "$arrayElemAt": [
       "$_r.captures",
       0
      ]
     },
     "route": {
      "$ifNull": [
       {
        "$arrayElemAt": [
         "$_r.captures",
         1
        ]
       },
       ""
      ]
     },
     "message": {
      "$ifNull": [
       {
        "$arrayElemAt": [
         "$_h.captures",
         0
        ]
       },
       {
        "$arrayElemAt": [
         "$_a.captures",
         0
        ]
       },
       "$log"
      ]
     }
    }
   },
   {
    "$set": {
     "subject": {
      "$switch": {
       "branches": [
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "/sector/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^sector_"
            }
           }
          ]
         },
         "then": "setor"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "/area/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^area_"
            }
           }
          ]
         },
         "then": "area"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(user/)?prop/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^property_"
            }
           }
          ]
         },
         "then": "propriedade"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/binding-users?/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^binding_user_"
            }
           }
          ]
         },
         "then": "vinculo"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/soil-analysis/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^soil_analysis_"
            }
           }
          ]
         },
         "then": "analise_solo"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/plant-analysis/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^plant_analysis_"
            }
           }
          ]
         },
         "then": "analise_foliar"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/ocr/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^ocr_"
            }
           }
          ]
         },
         "then": "leitura_laudo"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/planting/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^planting_advice_"
            }
           }
          ]
         },
         "then": "rec_correcao"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/fertilization-plan/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^fertilization_plan_advice_"
            }
           }
          ]
         },
         "then": "rec_manutencao"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/foliar-application/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^foliar_application_"
            }
           }
          ]
         },
         "then": "rec_foliar"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/parcelling/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^parcelling_advice_"
            }
           }
          ]
         },
         "then": "parcelamento"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/fertilizer-pack/"
            }
           }
          ]
         },
         "then": "pacote"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/products/fertilizer/"
            }
           }
          ]
         },
         "then": "fertilizante"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(agricultural-defensives|active-ingredients|pests)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^agricultural_defensive_"
            }
           }
          ]
         },
         "then": "defensivo"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/manufacturer/"
            }
           }
          ]
         },
         "then": "fabricante"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/cultures/"
            }
           }
          ]
         },
         "then": "cultura"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/request-products/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^request_product_"
            }
           }
          ]
         },
         "then": "solicitacao_produto"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(state-reference|fertilization-plan-reference)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(state_reference|fertilization_plan_reference)_"
            }
           }
          ]
         },
         "then": "regiao"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/field-diary/"
            }
           }
          ]
         },
         "then": "diario"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/support-tickets/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^support_ticket_"
            }
           }
          ]
         },
         "then": "suporte"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(login|logout|refresh|isauth|auth/|user/(register|recover))"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(login|logout|register)$"
            }
           }
          ]
         },
         "then": "acesso"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(consent|policies|policy-version)/"
            }
           }
          ]
         },
         "then": "termos"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(user/plan/|plan/|payments/|gateway/|invoicing/)"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(checkout_|plan_|payment_)"
            }
           }
          ]
         },
         "then": "plano"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/user/(get|updateProfile|profile/|getThemePreference|getPermissions)"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^user_profile_"
            }
           }
          ]
         },
         "then": "perfil"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(dashboard|advices/stats|prop/stats)|^/activity-history/"
            }
           }
          ]
         },
         "then": "painel"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(flora|bot)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^flora_"
            }
           }
          ]
         },
         "then": "flora"
        }
       ],
       "default": "outros"
      }
     },
     "collection": {
      "$switch": {
       "branches": [
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "/sector/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^sector_"
            }
           }
          ]
         },
         "then": "sectors"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "/area/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^area_"
            }
           }
          ]
         },
         "then": "areas"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(user/)?prop/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^property_"
            }
           }
          ]
         },
         "then": "props"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/binding-users?/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^binding_user_"
            }
           }
          ]
         },
         "then": "bindingusers"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/soil-analysis/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^soil_analysis_"
            }
           }
          ]
         },
         "then": "soilanalyses"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/plant-analysis/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^plant_analysis_"
            }
           }
          ]
         },
         "then": "plantanalyses"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/ocr/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^ocr_"
            }
           }
          ]
         },
         "then": null
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/planting/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^planting_advice_"
            }
           }
          ]
         },
         "then": "plantingadvices"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/fertilization-plan/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^fertilization_plan_advice_"
            }
           }
          ]
         },
         "then": "fertilizationplanadvices"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/foliar-application/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^foliar_application_"
            }
           }
          ]
         },
         "then": "foliarapplicationadvices"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/parcelling/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^parcelling_advice_"
            }
           }
          ]
         },
         "then": "parcellings"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/advices/fertilizer-pack/"
            }
           }
          ]
         },
         "then": "fertilizerpacks"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/products/fertilizer/"
            }
           }
          ]
         },
         "then": "fertilizers"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(agricultural-defensives|active-ingredients|pests)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^agricultural_defensive_"
            }
           }
          ]
         },
         "then": "agriculturaldefensives"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/manufacturer/"
            }
           }
          ]
         },
         "then": "manufacturers"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/cultures/"
            }
           }
          ]
         },
         "then": "cultures"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/request-products/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^request_product_"
            }
           }
          ]
         },
         "then": "requestproducts"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(state-reference|fertilization-plan-reference)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(state_reference|fertilization_plan_reference)_"
            }
           }
          ]
         },
         "then": "statereferences"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/field-diary/"
            }
           }
          ]
         },
         "then": "fielddiaryentries"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/support-tickets/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^support_ticket_"
            }
           }
          ]
         },
         "then": "supporttickets"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(login|logout|refresh|isauth|auth/|user/(register|recover))"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(login|logout|register)$"
            }
           }
          ]
         },
         "then": "users"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(consent|policies|policy-version)/"
            }
           }
          ]
         },
         "then": "consents"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(user/plan/|plan/|payments/|gateway/|invoicing/)"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^(checkout_|plan_|payment_)"
            }
           }
          ]
         },
         "then": "plans"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/user/(get|updateProfile|profile/|getThemePreference|getPermissions)"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^user_profile_"
            }
           }
          ]
         },
         "then": "users"
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(dashboard|advices/stats|prop/stats)|^/activity-history/"
            }
           }
          ]
         },
         "then": null
        },
        {
         "case": {
          "$or": [
           {
            "$regexMatch": {
             "input": "$route",
             "regex": "^/(flora|bot)/"
            }
           },
           {
            "$regexMatch": {
             "input": "$logType",
             "regex": "^flora_"
            }
           }
          ]
         },
         "then": null
        }
       ],
       "default": null
      }
     },
     "sessionNoise": {
      "$or": [
       {
        "$and": [
         {
          "$eq": [
           "$httpStatus",
           401
          ]
         },
         {
          "$regexMatch": {
           "input": "$message",
           "regex": "não está logado"
          }
         }
        ]
       },
       {
        "$and": [
         {
          "$eq": [
           "$httpStatus",
           406
          ]
         },
         {
          "$regexMatch": {
           "input": "$message",
           "regex": "Refresh-Token"
          }
         }
        ]
       }
      ]
     }
    }
   },
   {
    "$unset": [
     "_r",
     "_h",
     "_a",
     "log"
    ]
   }
  ]
 ],
 "v_properties": [
  "props",
  [
   {
    "$project": {
     "_id": 0,
     "userId": 1,
     "propertyId": {
      "$toString": "$_id"
     },
     "property": "$name"
    }
   },
   {
    "$lookup": {
     "from": "areas",
     "localField": "propertyId",
     "foreignField": "propId",
     "as": "_areas",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$set": {
     "areas": {
      "$size": "$_areas"
     }
    }
   },
   {
    "$unset": "_areas"
   }
  ]
 ],
 "v_areas": [
  "areas",
  [
   {
    "$project": {
     "_id": 0,
     "userId": 1,
     "propertyId": "$propId",
     "areaId": {
      "$toString": "$_id"
     },
     "area": "$name",
     "culture": 1
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "sectors",
     "localField": "areaId",
     "foreignField": "areaId",
     "as": "_sectors",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$project": {
     "userId": 1,
     "propertyId": 1,
     "property": {
      "$first": "$_p.name"
     },
     "areaId": 1,
     "area": 1,
     "culture": 1,
     "sectors": {
      "$size": "$_sectors"
     }
    }
   }
  ]
 ],
 "v_sectors": [
  "sectors",
  [
   {
    "$project": {
     "_id": 0,
     "sid": "$_id",
     "userId": 1,
     "propertyId": "$propId",
     "areaId": 1,
     "sectorId": {
      "$toString": "$_id"
     },
     "sector": "$name"
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "areas",
     "let": {
      "id": {
       "$convert": {
        "input": "$areaId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name",
        "culture": 1
       }
      }
     ],
     "as": "_a"
    }
   },
   {
    "$lookup": {
     "from": "soilanalyses",
     "localField": "sectorId",
     "foreignField": "sectors",
     "as": "_soilanalyses",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "plantanalyses",
     "localField": "sectorId",
     "foreignField": "sectors",
     "as": "_plantanalyses",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "plantingadvices",
     "localField": "sectorId",
     "foreignField": "sectors",
     "as": "_plantingadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "fertilizationplanadvices",
     "localField": "sectorId",
     "foreignField": "sectors",
     "as": "_fertilizationplanadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "foliarapplicationadvices",
     "localField": "sectorId",
     "foreignField": "sectors",
     "as": "_foliarapplicationadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "fielddiaryentries",
     "localField": "sid",
     "foreignField": "sectors",
     "as": "_fielddiaryentries",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$project": {
     "userId": 1,
     "propertyId": 1,
     "property": {
      "$first": "$_p.name"
     },
     "areaId": 1,
     "area": {
      "$first": "$_a.name"
     },
     "culture": {
      "$first": "$_a.culture"
     },
     "sectorId": 1,
     "sector": 1,
     "soilAnalyses": {
      "$size": "$_soilanalyses"
     },
     "leafAnalyses": {
      "$size": "$_plantanalyses"
     },
     "correctionRecommendations": {
      "$size": "$_plantingadvices"
     },
     "maintenanceRecommendations": {
      "$size": "$_fertilizationplanadvices"
     },
     "leafRecommendations": {
      "$size": "$_foliarapplicationadvices"
     },
     "diaryTasks": {
      "$size": "$_fielddiaryentries"
     }
    }
   }
  ]
 ],
 "v_analyses": [
  "soilanalyses",
  [
   {
    "$project": {
     "_id": 0,
     "userId": "$user",
     "type": {
      "$literal": "soil"
     },
     "analysisId": {
      "$toString": "$_id"
     },
     "name": 1,
     "sampledAt": 1,
     "culture": null,
     "propertyId": "$prop",
     "areaId": "$area",
     "sectorIds": "$sectors",
     "createdAt": 1
    }
   },
   {
    "$unionWith": {
     "coll": "plantanalyses",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "userId": "$user",
        "type": {
         "$literal": "leaf"
        },
        "analysisId": {
         "$toString": "$_id"
        },
        "name": 1,
        "sampledAt": {
         "$dateToString": {
          "date": "$sampleAt",
          "format": "%Y-%m-%d"
         }
        },
        "culture": 1,
        "propertyId": "$prop",
        "areaId": "$area",
        "sectorIds": "$sectors",
        "createdAt": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "areas",
     "let": {
      "id": {
       "$convert": {
        "input": "$areaId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_a"
    }
   },
   {
    "$lookup": {
     "from": "sectors",
     "let": {
      "ids": {
       "$map": {
        "input": {
         "$ifNull": [
          "$sectorIds",
          []
         ]
        },
        "in": {
         "$convert": {
          "input": "$$this",
          "to": "objectId",
          "onError": null,
          "onNull": null
         }
        }
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$in": [
          "$_id",
          "$$ids"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1
       }
      }
     ],
     "as": "_s"
    }
   },
   {
    "$lookup": {
     "from": "plantingadvices",
     "localField": "analysisId",
     "foreignField": "soilAnalysis",
     "as": "_plantingadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "fertilizationplanadvices",
     "localField": "analysisId",
     "foreignField": "soilAnalysis",
     "as": "_fertilizationplanadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 1
       }
      }
     ]
    }
   },
   {
    "$project": {
     "userId": 1,
     "type": 1,
     "analysisId": 1,
     "name": 1,
     "sampledAt": 1,
     "culture": 1,
     "createdAt": 1,
     "property": {
      "$first": "$_p.name"
     },
     "area": {
      "$first": "$_a.name"
     },
     "sectors": "$_s.name",
     "usedInCorrectionRecommendations": {
      "$size": "$_plantingadvices"
     },
     "usedInMaintenanceRecommendations": {
      "$size": "$_fertilizationplanadvices"
     }
    }
   }
  ]
 ],
 "v_advices": [
  "plantingadvices",
  [
   {
    "$project": {
     "_id": 0,
     "userId": "$user",
     "type": {
      "$literal": "correction"
     },
     "adviceId": {
      "$toString": "$_id"
     },
     "name": 1,
     "createdAt": 1,
     "propertyId": "$prop",
     "areaId": "$area",
     "sectorIds": "$sectors",
     "soilAnalysisId": "$soilAnalysis",
     "productIds": {
      "$concatArrays": [
       {
        "$cond": [
         {
          "$ifNull": [
           "$calagem.product",
           false
          ]
         },
         [
          "$calagem.product"
         ],
         []
        ]
       },
       {
        "$ifNull": [
         "$adubacao.products.productId",
         []
        ]
       }
      ]
     }
    }
   },
   {
    "$unionWith": {
     "coll": "fertilizationplanadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "userId": "$user",
        "type": {
         "$literal": "maintenance"
        },
        "adviceId": {
         "$toString": "$_id"
        },
        "name": 1,
        "createdAt": 1,
        "propertyId": "$prop",
        "areaId": "$area",
        "sectorIds": "$sectors",
        "soilAnalysisId": "$soilAnalysis",
        "parcellingId": "$parcelling",
        "correctionAdviceId": "$plantingAdvice",
        "cropStage": 1,
        "fertilizations": {
         "$size": {
          "$ifNull": [
           "$fertilizations",
           []
          ]
         }
        },
        "mixtures": {
         "$size": {
          "$ifNull": [
           "$mixtures",
           []
          ]
         }
        }
       }
      }
     ]
    }
   },
   {
    "$unionWith": {
     "coll": "foliarapplicationadvices",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "userId": "$user",
        "type": {
         "$literal": "leaf"
        },
        "adviceId": {
         "$toString": "$_id"
        },
        "name": 1,
        "createdAt": 1,
        "applicationDate": 1,
        "propertyId": "$prop",
        "areaId": "$area",
        "sectorIds": "$sectors",
        "products": "$products.productCommercialName.name"
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "areas",
     "let": {
      "id": {
       "$convert": {
        "input": "$areaId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_a"
    }
   },
   {
    "$lookup": {
     "from": "sectors",
     "let": {
      "ids": {
       "$map": {
        "input": {
         "$ifNull": [
          "$sectorIds",
          []
         ]
        },
        "in": {
         "$convert": {
          "input": "$$this",
          "to": "objectId",
          "onError": null,
          "onNull": null
         }
        }
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$in": [
          "$_id",
          "$$ids"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1
       }
      }
     ],
     "as": "_s"
    }
   },
   {
    "$lookup": {
     "from": "soilanalyses",
     "let": {
      "id": {
       "$convert": {
        "input": "$soilAnalysisId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_sa"
    }
   },
   {
    "$lookup": {
     "from": "parcellings",
     "let": {
      "id": {
       "$convert": {
        "input": "$parcellingId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name",
        "culture": 1,
        "cropStage": 1
       }
      }
     ],
     "as": "_pa"
    }
   },
   {
    "$lookup": {
     "from": "plantingadvices",
     "let": {
      "id": {
       "$convert": {
        "input": "$correctionAdviceId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_ca"
    }
   },
   {
    "$lookup": {
     "from": "fertilizers",
     "let": {
      "ids": {
       "$map": {
        "input": {
         "$ifNull": [
          "$productIds",
          []
         ]
        },
        "in": {
         "$convert": {
          "input": "$$this",
          "to": "objectId",
          "onError": null,
          "onNull": null
         }
        }
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$in": [
          "$_id",
          "$$ids"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1
       }
      }
     ],
     "as": "_f"
    }
   },
   {
    "$project": {
     "userId": 1,
     "type": 1,
     "adviceId": 1,
     "name": 1,
     "createdAt": 1,
     "applicationDate": 1,
     "cropStage": 1,
     "fertilizations": 1,
     "mixtures": 1,
     "property": {
      "$first": "$_p.name"
     },
     "area": {
      "$first": "$_a.name"
     },
     "sectors": "$_s.name",
     "soilAnalysis": {
      "$first": "$_sa.name"
     },
     "parcelling": {
      "$first": "$_pa"
     },
     "correctionRecommendation": {
      "$first": "$_ca.name"
     },
     "products": {
      "$ifNull": [
       "$products",
       "$_f.name"
      ]
     }
    }
   }
  ]
 ],
 "v_parcellings": [
  "parcellings",
  [
   {
    "$project": {
     "_id": 0,
     "parcellingId": {
      "$toString": "$_id"
     },
     "userId": 1,
     "bindingUserIds": 1,
     "isPublic": 1,
     "name": 1,
     "culture": 1,
     "cropStage": 1,
     "typeParcelling": 1,
     "farmIds": 1
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "ids": {
       "$map": {
        "input": {
         "$ifNull": [
          "$farmIds",
          []
         ]
        },
        "in": {
         "$convert": {
          "input": "$$this",
          "to": "objectId",
          "onError": null,
          "onNull": null
         }
        }
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$in": [
          "$_id",
          "$$ids"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1
       }
      }
     ],
     "as": "_f"
    }
   },
   {
    "$set": {
     "properties": {
      "$cond": [
       {
        "$eq": [
         "$isPublic",
         true
        ]
       },
       [],
       "$_f.name"
      ]
     }
    }
   },
   {
    "$unset": [
     "_f",
     "farmIds"
    ]
   }
  ]
 ],
 "v_catalog": [
  "fertilizers",
  [
   {
    "$project": {
     "_id": 0,
     "kind": {
      "$literal": "fertilizer"
     },
     "itemId": {
      "$toString": "$_id"
     },
     "userId": "$owner",
     "isPublic": 1,
     "name": 1,
     "active": 1,
     "category": 1,
     "manufacturerId": "$manufacturer"
    }
   },
   {
    "$unionWith": {
     "coll": "manufacturers",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "kind": {
         "$literal": "manufacturer"
        },
        "itemId": {
         "$toString": "$_id"
        },
        "userId": "$user",
        "isPublic": 1,
        "name": "$tradingName"
       }
      }
     ]
    }
   },
   {
    "$unionWith": {
     "coll": "fertilizerpacks",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "kind": {
         "$literal": "pack"
        },
        "itemId": {
         "$toString": "$_id"
        },
        "userId": 1,
        "isPublic": {
         "$literal": false
        },
        "name": 1,
        "packIds": [
         "$N",
         "$P2O5",
         "$K2O",
         "$Ca",
         "$Mg",
         "$S",
         "$B",
         "$Cu",
         "$Fe",
         "$Mn",
         "$Zn"
        ]
       }
      }
     ]
    }
   },
   {
    "$unionWith": {
     "coll": "cultures",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "kind": {
         "$literal": "culture"
        },
        "itemId": {
         "$toString": "$_id"
        },
        "userId": 1,
        "isPublic": 1,
        "name": 1
       }
      }
     ]
    }
   },
   {
    "$unionWith": {
     "coll": "agriculturaldefensives",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "kind": {
         "$literal": "defensive"
        },
        "itemId": {
         "$toString": "$_id"
        },
        "userId": 1,
        "isPublic": 1,
        "name": "$commercialName",
        "category": 1,
        "manufacturerId": "$manufacturer",
        "classes": "$class.class",
        "activeIngredients": "$activeIngredients.name"
       }
      }
     ]
    }
   },
   {
    "$unionWith": {
     "coll": "requestproducts",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "kind": {
         "$literal": "productRequest"
        },
        "itemId": {
         "$toString": "$_id"
        },
        "userId": 1,
        "isPublic": {
         "$literal": false
        },
        "name": 1,
        "category": 1,
        "status": 1,
        "manufacturerName": "$manufacturer",
        "createdAt": 1
       }
      }
     ]
    }
   },
   {
    "$lookup": {
     "from": "manufacturers",
     "let": {
      "id": {
       "$convert": {
        "input": "$manufacturerId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$tradingName"
       }
      }
     ],
     "as": "_m"
    }
   },
   {
    "$lookup": {
     "from": "fertilizers",
     "let": {
      "ids": {
       "$map": {
        "input": {
         "$ifNull": [
          "$packIds",
          []
         ]
        },
        "in": {
         "$convert": {
          "input": "$$this",
          "to": "objectId",
          "onError": null,
          "onNull": null
         }
        }
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$in": [
          "$_id",
          "$$ids"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1
       }
      }
     ],
     "as": "_pk"
    }
   },
   {
    "$set": {
     "manufacturer": {
      "$ifNull": [
       {
        "$first": "$_m.name"
       },
       "$manufacturerName"
      ]
     },
     "packItems": {
      "$cond": [
       {
        "$eq": [
         "$kind",
         "pack"
        ]
       },
       "$_pk.name",
       "$$REMOVE"
      ]
     }
    }
   },
   {
    "$unset": [
     "_m",
     "_pk",
     "packIds",
     "manufacturerId",
     "manufacturerName"
    ]
   }
  ]
 ],
 "v_diary": [
  "sectors",
  [
   {
    "$project": {
     "_id": 0,
     "sid": "$_id",
     "userId": 1,
     "propertyId": "$propId",
     "areaId": 1,
     "sector": "$name"
    }
   },
   {
    "$lookup": {
     "from": "fielddiaryentries",
     "localField": "sid",
     "foreignField": "sectors",
     "as": "e",
     "pipeline": [
      {
       "$project": {
        "_id": 0,
        "entryId": {
         "$toString": "$_id"
        },
        "title": 1,
        "entryType": 1,
        "category": 1,
        "taskStatus": 1,
        "scheduledDate": 1,
        "origin": 1,
        "plan": "$source.planName",
        "createdAt": 1
       }
      }
     ]
    }
   },
   {
    "$unwind": "$e"
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "areas",
     "let": {
      "id": {
       "$convert": {
        "input": "$areaId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_a"
    }
   },
   {
    "$project": {
     "userId": 1,
     "property": {
      "$first": "$_p.name"
     },
     "area": {
      "$first": "$_a.name"
     },
     "sector": 1,
     "entryId": "$e.entryId",
     "title": "$e.title",
     "entryType": "$e.entryType",
     "category": "$e.category",
     "taskStatus": "$e.taskStatus",
     "scheduledDate": "$e.scheduledDate",
     "origin": "$e.origin",
     "plan": "$e.plan",
     "createdAt": "$e.createdAt"
    }
   }
  ]
 ],
 "v_area_parcellings": [
  "areas",
  [
   {
    "$project": {
     "_id": 0,
     "userId": 1,
     "propertyId": "$propId",
     "areaId": {
      "$toString": "$_id"
     },
     "area": "$name",
     "culture": 1
    }
   },
   {
    "$lookup": {
     "from": "props",
     "let": {
      "id": {
       "$convert": {
        "input": "$propertyId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name"
       }
      }
     ],
     "as": "_p"
    }
   },
   {
    "$lookup": {
     "from": "parcellings",
     "let": {
      "culture": "$culture",
      "prop": "$propertyId"
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$and": [
          {
           "$eq": [
            "$culture",
            "$$culture"
           ]
          },
          {
           "$or": [
            {
             "$eq": [
              "$isPublic",
              true
             ]
            },
            {
             "$in": [
              "$$prop",
              {
               "$ifNull": [
                "$farmIds",
                []
               ]
              }
             ]
            }
           ]
          }
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": 1,
        "cropStage": 1,
        "isPublic": 1
       }
      }
     ],
     "as": "compatibleParcellings"
    }
   },
   {
    "$project": {
     "userId": 1,
     "property": {
      "$first": "$_p.name"
     },
     "area": 1,
     "culture": 1,
     "compatibleTotal": {
      "$size": "$compatibleParcellings"
     },
     "compatibleParcellings": 1
    }
   }
  ]
 ],
 "v_support": [
  "supporttickets",
  [
   {
    "$project": {
     "_id": 0,
     "userId": "$user",
     "subject": 1,
     "status": 1,
     "createdAt": 1,
     "updatedAt": 1,
     "messages": {
      "$size": {
       "$ifNull": [
        "$messages",
        []
       ]
      }
     }
    }
   }
  ]
 ],
 "v_consents": [
  "consents",
  [
   {
    "$project": {
     "_id": 0,
     "userId": 1,
     "type": 1,
     "status": 1,
     "timestamp": 1,
     "revokedAt": 1
    }
   }
  ]
 ],
 "v_regions": [
  "statereferences",
  [
   {
    "$project": {
     "_id": 0,
     "isPublic": {
      "$literal": true
     },
     "referenceCode": 1,
     "stateCode": 1,
     "description": 1
    }
   }
  ]
 ],
 "v_account": [
  "users",
  [
   {
    "$match": {
     "deletedAt": null,
     "role": {
      "$in": [
       "farmer",
       "consultant",
       "company"
      ]
     }
    }
   },
   {
    "$project": {
     "_id": 0,
     "userId": {
      "$toString": "$_id"
     },
     "role": 1,
     "status": 1,
     "consultantId": "$binding.owner",
     "companyId": "$binding.rootOwner",
     "planId": "$subscription.plan",
     "subscriptionStatus": "$subscription.status",
     "paymentStatus": "$subscription.paymentStatus",
     "expiresIn": "$subscription.expiresIn",
     "totalProps": "$subscription.totalProps",
     "totalSamples": "$subscription.totalSamples"
    }
   },
   {
    "$lookup": {
     "from": "plans",
     "let": {
      "id": {
       "$convert": {
        "input": "$planId",
        "to": "objectId",
        "onError": null,
        "onNull": null
       }
      }
     },
     "pipeline": [
      {
       "$match": {
        "$expr": {
         "$eq": [
          "$_id",
          "$$id"
         ]
        }
       }
      },
      {
       "$project": {
        "_id": 0,
        "name": "$name",
        "maxProps": 1,
        "maxSamples": 1
       }
      }
     ],
     "as": "_pl"
    }
   },
   {
    "$set": {
     "plan": {
      "$first": "$_pl.name"
     },
     "maxProps": {
      "$first": "$_pl.maxProps"
     },
     "maxSamples": {
      "$first": "$_pl.maxSamples"
     }
    }
   },
   {
    "$unset": [
     "_pl",
     "planId"
    ]
   }
  ]
 ]
};
const indexes = [["sectors",{"userId":1}],["areas",{"userId":1}],["soilanalyses",{"user":1}],["plantanalyses",{"user":1}],["plantingadvices",{"user":1}],["fertilizationplanadvices",{"user":1}],["foliarapplicationadvices",{"user":1}],["plantingadvices",{"soilAnalysis":1}],["fertilizationplanadvices",{"soilAnalysis":1}],["parcellings",{"userId":1}],["parcellings",{"bindingUserIds":1}],["manufacturers",{"user":1}],["manufacturers",{"isPublic":1}],["cultures",{"userId":1}],["agriculturaldefensives",{"userId":1}],["agriculturaldefensives",{"isPublic":1}],["requestproducts",{"userId":1}],["logs",{"author":1,"createdAt":-1}],["supporttickets",{"user":1}],["consents",{"userId":1}],["parcellings",{"culture":1}],["logs",{"author":1,"createdAt":-1}],["logs",{"status":1,"createdAt":-1}],["logs",{"logType":1,"createdAt":-1}]];

for (const [col, key] of indexes) print(`índice ${col} ${JSON.stringify(key)} -> ${d.getCollection(col).createIndex(key)}`);

const existing = new Set(d.getCollectionNames());
for (const [name, [source, pipeline]] of Object.entries(views)) {
  if (existing.has(name)) d.runCommand({ collMod: name, viewOn: source, pipeline });
  else d.createView(name, source, pipeline);
  print(`view ${name} (sobre ${source}) ok`);
}

const privileges = Object.keys(views).map((v) => ({ resource: { db: 'practium', collection: v }, actions: ['find'] }));
if (d.getRole('investigadorViews')) d.updateRole('investigadorViews', { privileges, roles: [] });
else d.createRole({ role: 'investigadorViews', privileges, roles: [] });
print('papel investigadorViews: find só nas views');
