import { useState, useEffect } from "react"

type AIProvider = "anthropic" | "gemini" | "nvidia";
const supportedProviders = ['anthropic', 'gemini', 'nvidia'] as const;

interface AIModel {
    id: string;
    name: string;
    recommended: boolean;
}
interface configType{
    provider: string;
    modelId: string;
}

export default function Settings(){
    const [provider, setProvider] = useState<AIProvider | "">("");
    const [apiKey, setApiKey] = useState<string>(""); 
    const [modelList, setModelList] = useState<AIModel[]>([]); 
    const [modelId, setModelId] = useState<string>(""); 
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [savedConfig, setSavedConfig] = useState<configType | null>(null);
    const [error , setError] = useState<string | null>(null);
    const [savedProvider, setSavedProvider] = useState<AIProvider | "">("");
    const [isSaveSuccessful, setIsSaveSuccessful] = useState<boolean>(false);
    const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);

    async function discoveryHandler(){
        setIsLoading(true);
        setError(null);
        setModelId("");
        try{
            const response = await fetch("/ai-config/models", {
                method: 'POST',
                credentials: "include",
                headers: {
                    "Content-Type":"application/json"
                },
                body: JSON.stringify({
                    provider,
                    apiKey
                })
            })
            if(!response.ok){
                throw new Error("Discovery Failure");
            }
            const data = await response.json();
            setModelList(data.models);
        }catch(error){
            setError(error instanceof Error ? error.message : "Something went wrong");
            setModelList([]);
            setModelId("");
        }finally{
            setIsLoading(false);
        }
    }

    async function saveConfigHandler(){
        setIsSaveSuccessful(false);
        setIsLoading(true);
        setError(null);
        try{
            if(provider !== savedProvider){
                if(!apiKey){
                    throw new Error("Please enter your API key");
                }
            }
            if(!modelId){
                throw new Error("Please discover and select a model before saving");
            }
            const response = await fetch('/ai-config', {
                method: 'PUT',
                credentials: "include",
                headers:{
                    "Content-Type":"application/json"
                },
                body: JSON.stringify({
                    provider,
                    modelId,
                    ...(apiKey ? {apiKey: apiKey} : {})
                })
            })
            if(!response.ok){
                throw new Error("Unable to save the config");
            };
            const data = await response.json();
            setSavedConfig(data);
            setIsSaveSuccessful(true);
            setSavedProvider(data.provider);
            setApiKey('');
        }catch(error){
            setError(error instanceof Error ? error.message : "Something went wrong");
        }finally{
            setIsLoading(false);
        }
    }

    async function deleteConfigHandler(){
        setIsLoading(true);
        try{
            const response = await fetch('/ai-config', {
                method: 'DELETE',
                credentials: 'include'
            })
            if(!response.ok){
                throw new Error("Unable to delete config");
            }
            setSavedConfig(null);
            setSavedProvider("");
            setProvider("");
            setApiKey("");
            setModelList([]);
            setModelId("");
            setError(null);
            setIsSaveSuccessful(false);
        }catch(error){
            setError(error instanceof Error ? error.message : "Something went wrong");
        }finally{
            setIsLoading(false);
        }
    }

    useEffect(()=>{
        async function fetchConfig(){
            try{
                const response = await fetch('/ai-config', {
                    method: 'GET',
                    credentials: "include"
                })
                if (response.status === 404) {
                    return;
                }

                if (!response.ok) {
                    throw new Error("Unable to fetch existing config");
                }
                const data = await response.json();
                setSavedConfig(data);
                setProvider(data.provider);
                setSavedProvider(data.provider);
                setModelId(data.modelId);
                const modelResponse = await fetch('/ai-config/models', {
                    method: 'GET',
                    credentials: 'include',
                })
                if(!modelResponse.ok){
                    throw new Error("Unable to fetch existing model list");
                }
                const existingModelData = await modelResponse.json();
                setModelList(existingModelData.models);
            }catch(error){
                setError(error instanceof Error ? error.message : "Something went wrong");
            }
        }
        fetchConfig();
    }, [])

    
return (
    <div className="settings-page">
        <div className="settings-header">
            <h2>AI Configuration</h2>
            <p>Configure your AI provider to power PRism code reviews.</p>
        </div>

        <div className="settings-card">

            <div className="form-group">
                <label htmlFor="provider">AI Provider</label>
                <select
                    className="form-control"
                    name="provider"
                    id="provider"
                    value={provider}
                    onChange={(event) => {
                        setIsSaveSuccessful(false);
                        setApiKey("");
                        setModelList([]);
                        setModelId("");
                        setError(null);
                        if (supportedProviders.includes(event.target.value as AIProvider)) {
                            setProvider(event.target.value as AIProvider);
                        }
                    }}
                >
                    <option value="">Select a Provider</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="nvidia">NVIDIA</option>
                </select>
            </div>

            <div className="form-group">
                <label htmlFor="apiKey">API Key</label>
                <input
                    className="form-control"
                    type="password"
                    id="apiKey"
                    name="apiKey"
                    value={apiKey}
                    onChange={(event) => {
                        setIsSaveSuccessful(false);
                        setApiKey(event.target.value);
                        setModelList([]);
                        setModelId("");
                        setError(null);
                    }}
                    placeholder="Enter your provider's API key"
                />

                {savedConfig && provider === savedProvider && (
                    <p className="helper-text">
                        API key already configured. Enter a new key only if you want to replace it.
                    </p>
                )}
            </div>

            <button
                className="secondary-button"
                type="button"
                disabled={!provider || !apiKey || isLoading}
                onClick={discoveryHandler}
            >
                {isLoading ? "Please wait..." : "Discover Models"}
            </button>

            {modelList.length !== 0 && (
                <div className="form-group model-group">
                    <label htmlFor="model-dropdown">Available Models</label>

                    <div className="model-dropdown">
                        <button
                            type="button"
                            id="model-dropdown"
                            className="model-dropdown-trigger"
                            onClick={() => setIsModelDropdownOpen(prev => !prev)}
                        >
                            <span>
                                {modelList.find(model => model.id === modelId)?.name
                                    || "Select a Model"}
                            </span>

                            <span className="dropdown-arrow">
                                {isModelDropdownOpen ? "▲" : "▼"}
                            </span>
                        </button>

                        {isModelDropdownOpen && (
                            <div className="model-dropdown-options">
                                {modelList.map(model => (
                                    <button
                                        type="button"
                                        key={model.id}
                                        className={`model-option ${
                                            modelId === model.id ? "selected" : ""
                                        }`}
                                        onClick={() => {
                                            setIsSaveSuccessful(false);
                                            setModelId(model.id);
                                            setIsModelDropdownOpen(false);
                                        }}
                                    >
                                        <span>{model.name}</span>

                                        {model.recommended && (
                                            <span className="recommended-badge">
                                                Recommended
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="settings-actions">
                <button
                    className="primary-button"
                    type="button"
                    disabled={!provider || !modelId || (provider !== savedProvider && !apiKey) || isLoading}
                    onClick={saveConfigHandler}
                >
                    Save Configuration
                </button>

                {savedConfig && (
                    <button
                        className="danger-button"
                        type="button"
                        onClick={deleteConfigHandler}
                        disabled={isLoading}
                    >
                        Delete Configuration
                    </button>
                )}
            </div>

            {isSaveSuccessful && (
                <p className="success-message">
                    AI configuration saved successfully!
                </p>
            )}

            {error && (
                <p className="error-message">{error}</p>
            )}

            {provider === 'nvidia' && (
                <div className="nvidia-notice">
                    <strong>NVIDIA — Experimental</strong>
                    <p>
                        NVIDIA integration is experimental. Model discovery and API-key
                        validation may be unreliable. Currently, only
                        <code>poolside/laguna-xs-2.1</code> has been verified for PR reviews.
                    </p>
                </div>
            )}
        </div>
    </div>
);
}